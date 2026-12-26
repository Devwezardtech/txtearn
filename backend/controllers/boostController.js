import mongoose from "mongoose";
import BoostCampaign from "../models/BoostCampaign.js";
import Post from "../models/Post.js";
import User from "../models/User.js";
import Transaction from "../models/Transaction.js";
import CreatorEarning from "../models/CreatorEarning.js";
import AdImpression from "../models/AdImpression.js";
import PlatformConfig from "../models/PlatformConfig.js";
import { logger } from "../utils/logger.js";

// Boost configuration (Prompt 9 proposed values)
const BOOST_CONFIG = {
  // Starting proposed budget: $0.29 per day
  startingDailyBudget: 0.29,
  // Proposed limit: 5 boosted posts per user per day (configurable)
  maxBoostedPostsPerDay: 5,
  // Campaign duration options in days
  durationOptions: [1, 3, 7, 14, 30],
  // Revenue allocation from finalizedBoost revenue
  revenueAllocation: {
    platformPercent: 90,
    readerRewardPoolPercent: 10,
  },
  // Spending tracking
  minSpendIncrement: 0.01, // Minimum spend tracking increment
};

const roundMoney = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 1000000) / 1000000;

export const getCreatorEarningsBalance = async (userId) => {
  let cfg = await PlatformConfig.findOne({ key: "platform" }).lean();
  if (!cfg) cfg = { adPayPer100kViewsUsd: 1, creatorSharePercent: 60, platformSharePercent: 40 };
  const adPayPer100kViewsUsd = Number(cfg.adPayPer100kViewsUsd ?? 1);
  const creatorSharePercent = Number(cfg.creatorSharePercent ?? 60);
  const perViewUsd = adPayPer100kViewsUsd / 100000;

  const myPosts = await Post.find({ user: userId, isDeleted: false }).select("viewsCount").lean();
  const totalPostViews = myPosts.reduce((sum, p) => sum + (p.viewsCount || 0), 0);
  const grossAdRevenue = totalPostViews * perViewUsd;
  const estimatedEarningsGross = grossAdRevenue * (creatorSharePercent / 100);

  const spentAgg = await Transaction.aggregate([
    {
      $match: {
        user: new mongoose.Types.ObjectId(String(userId)),
        type: "boost_payment",
        status: "completed",
        "metadata.fundingSource": "earnings",
      },
    },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);
  const refundAgg = await Transaction.aggregate([
    {
      $match: {
        user: new mongoose.Types.ObjectId(String(userId)),
        type: "boost_refund",
        status: "completed",
        "metadata.fundingSource": "earnings",
      },
    },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);
  const earningsBoostSpent = Math.max(0, Number(spentAgg?.[0]?.total || 0) - Number(refundAgg?.[0]?.total || 0));
  const availableEarnings = Math.max(0, roundMoney(estimatedEarningsGross - earningsBoostSpent));

  return {
    estimatedEarningsGross: roundMoney(estimatedEarningsGross),
    earningsBoostSpent: roundMoney(earningsBoostSpent),
    availableEarnings,
    totalPostViews,
    adPayPer100kViewsUsd,
    creatorSharePercent,
  };
};

// =====================
// GET /api/boost/config - Public boost config for users
// =====================
export const getBoostConfig = async (req, res, next) => {
  try {
    const cfg = await PlatformConfig.findOne({ key: "platform" }).lean();
    const boostStartingDailyBudget = Number(cfg?.boostStartingDailyBudget ?? BOOST_CONFIG.startingDailyBudget);
    const maxBoostedPostsPerDay = Number(cfg?.maxBoostedPostsPerDay ?? BOOST_CONFIG.maxBoostedPostsPerDay);
    return res.json({
      success: true,
      config: {
        boostStartingDailyBudget: Number.isFinite(boostStartingDailyBudget) && boostStartingDailyBudget > 0 ? boostStartingDailyBudget : BOOST_CONFIG.startingDailyBudget,
        maxBoostedPostsPerDay: Number.isFinite(maxBoostedPostsPerDay) && maxBoostedPostsPerDay > 0 ? Math.floor(maxBoostedPostsPerDay) : BOOST_CONFIG.maxBoostedPostsPerDay,
        durationOptions: BOOST_CONFIG.durationOptions,
      },
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// POST /api/boost - Create boost campaign
// =====================
export const createBoostCampaign = async (req, res, next) => {
  try {
    const { postId, budget, durationDays } = req.body;
    const advertiserId = req.user.id;

    // Validate post exists and belongs to user
    const post = await Post.findById(postId);
    if (!post || post.isDeleted) {
      return res.status(404).json({ success: false, message: "Post not found." });
    }
    if (post.user.toString() !== advertiserId) {
      return res.status(403).json({ success: false, message: "Not authorized to boost this post." });
    }

    // Check: user cannot have more than maxBoostedPostsPerDay active campaigns
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const tomorrowStart = new Date(todayStart);
    tomorrowStart.setDate(tomorrowStart.getDate() + 1);

    const activeToday = await BoostCampaign.countDocuments({
      advertiser: advertiserId,
      status: "active",
      startDate: { $gte: todayStart, $lt: tomorrowStart },
    });

    let cfg = await PlatformConfig.findOne({ key: "platform" }).lean();
    const maxBoostedPostsPerDay = Number(cfg?.maxBoostedPostsPerDay ?? BOOST_CONFIG.maxBoostedPostsPerDay);
    const maxPerDay = Number.isFinite(maxBoostedPostsPerDay) && maxBoostedPostsPerDay > 0 ? Math.floor(maxBoostedPostsPerDay) : BOOST_CONFIG.maxBoostedPostsPerDay;
    if (activeToday >= maxPerDay) {
      return res.status(400).json({
        success: false,
        message: `Maximum ${maxPerDay} boost campaign(s) active per day.`,
      });
    }

    // Determine budget: use admin-configured starting daily budget as minimum/default
    const startingDailyBudget = Number(cfg?.boostStartingDailyBudget ?? BOOST_CONFIG.startingDailyBudget);
    const minDailyBudget = Number.isFinite(startingDailyBudget) && startingDailyBudget > 0 ? startingDailyBudget : BOOST_CONFIG.startingDailyBudget;
    const requestedDailyBudget = Number(budget);
    const dailyBudget = Number.isFinite(requestedDailyBudget) && requestedDailyBudget > 0 ? requestedDailyBudget : minDailyBudget;
    if (dailyBudget + 1e-9 < minDailyBudget) {
      return res.status(400).json({
        success: false,
        message: `Daily budget must be at least $${minDailyBudget}/day.`,
        minDailyBudget,
      });
    }
    const normalizedDurationDays = Math.max(1, parseInt(durationDays, 10) || 1);
    const totalBudget = roundMoney(dailyBudget * normalizedDurationDays);

    // Create campaign - starts as pending_payment, activates only after payment verification
    const campaign = await BoostCampaign.create({
      advertiser: advertiserId,
      post: postId,
      budget: totalBudget,
      spent: 0,
      status: "pending_payment",
      durationDays: normalizedDurationDays,
      startDate: new Date(),
      endDate: new Date(Date.now() + normalizedDurationDays * 24 * 60 * 60 * 1000),
    });

    // Mark post as boosted
    post.isBoosted = true;
    post.boostCampaign = campaign._id;
    await post.save();

    logger.info(`Boost campaign created: ${campaign._id} by user ${advertiserId} budget=$${totalBudget}`);

    return res.status(201).json({
      success: true,
      message: "Boost campaign created.",
      campaign,
      dailyBudget,
      totalBudget,
      config: BOOST_CONFIG,
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// GET /api/boost/me - Get user's boost campaigns
// =====================
export const getMyBoostCampaigns = async (req, res, next) => {
  try {
    const campaigns = await BoostCampaign.find({ advertiser: req.user.id })
      .populate("post", "content isBoosted isSponsored")
      .sort({ createdAt: -1 });

    // Enhance with spending stats
    const enhancedCampaigns = await Promise.all(campaigns.map(async (campaign) => {
      // Get actual spent/impressions from ad impressions for this post+campaign
      const adImps = await AdImpression.find({
        post: campaign.post?._id,
        // Only count impressions during campaign period
      }).lean();

      const totalImpressions = adImps.length;
      const validImpressions = adImps.filter(
        (imp) => imp.providerStatus === "valid"
      ).length;

      const inferredDurationDays = Math.max(
        1,
        Math.round((new Date(campaign.endDate) - new Date(campaign.startDate)) / (24 * 60 * 60 * 1000)) || 1
      );

      return {
        ...campaign.toObject(),
        durationDays: campaign.durationDays || inferredDurationDays,
        totalImpressions,
        validImpressions,
        // Calculate effective spend based on delivery (simplified)
        // In production, this would track per-impression costs
        spent: campaign.spent,
        remainingBudget: Math.max(0, campaign.budget - campaign.spent),
        // Campaign progress
        progressPercent:
          campaign.budget > 0 ? Math.round((campaign.spent / campaign.budget) * 100) : 0,
        isExpired: new Date() > campaign.endDate,
      };
    }));

    return res.json({ success: true, campaigns: enhancedCampaigns });
  } catch (err) {
    next(err);
  }
};

// =====================
// POST /api/boost/:campaignId/pay - Pay for own campaign (earnings / demo wallet)
// =====================
export const payBoostCampaign = async (req, res, next) => {
  try {
    const campaign = await BoostCampaign.findOne({
      _id: req.params.campaignId,
      advertiser: req.user.id,
    });
    if (!campaign) {
      return res.status(404).json({ success: false, message: "Campaign not found." });
    }
    if (campaign.status === "active") {
      return res.status(400).json({ success: false, message: "Campaign already active." });
    }
    if (campaign.status !== "pending_payment") {
      return res.status(400).json({ success: false, message: "Campaign cannot be paid in its current status." });
    }

    const paymentMethod = String(req.body?.paymentMethod || "earnings").toLowerCase();
    if (!["earnings", "wallet", "bank", "paymongo"].includes(paymentMethod)) {
      return res.status(400).json({ success: false, message: "Invalid payment method." });
    }

    // Bank/PayMongo/Wallet online payments are planned integrations (not active yet)
    if (paymentMethod === "bank" || paymentMethod === "paymongo" || paymentMethod === "wallet") {
      const label = paymentMethod === "bank" ? "Bank" : paymentMethod === "paymongo" ? "PayMongo" : "Wallet";
      return res.status(400).json({
        success: false,
        message: `${label} payment is coming soon. Please use your earnings for now.`,
        code: "PAYMENT_METHOD_UNAVAILABLE",
      });
    }

    let fundingMeta = { fundingSource: paymentMethod };
    let earningsBalance = null;

    if (paymentMethod === "earnings") {
      earningsBalance = await getCreatorEarningsBalance(req.user.id);
      const required = roundMoney(campaign.budget);
      if (earningsBalance.availableEarnings + 1e-9 < required) {
        return res.status(400).json({
          success: false,
          message: "Insufficient earnings balance to boost this post.",
          code: "INSUFFICIENT_EARNINGS",
          required,
          availableEarnings: earningsBalance.availableEarnings,
          estimatedEarnings: earningsBalance.estimatedEarningsGross,
          earningsBoostSpent: earningsBalance.earningsBoostSpent,
        });
      }
      fundingMeta = {
        fundingSource: "earnings",
        estimatedEarningsGross: earningsBalance.estimatedEarningsGross,
        earningsBoostSpentBefore: earningsBalance.earningsBoostSpent,
        availableEarningsBefore: earningsBalance.availableEarnings,
        availableEarningsAfter: roundMoney(earningsBalance.availableEarnings - required),
      };
    }

    // Activate campaign
    campaign.status = "active";
    await campaign.save();

    const post = await Post.findById(campaign.post);
    if (post && post.user.toString() === campaign.advertiser.toString()) {
      post.isBoosted = true;
      post.boostCampaign = campaign._id;
      await post.save();
    }

    try {
      await Transaction.create({
        user: req.user.id,
        type: "boost_payment",
        amount: campaign.budget,
        currency: "USD",
        status: "completed",
        reference: campaign._id.toString(),
        sourceType: "BoostCampaign",
        description:
          paymentMethod === "earnings"
            ? `Boost campaign paid from creator earnings for post ${String(campaign.post).slice(-6)}`
            : `Boost campaign payment for post ${String(campaign.post).slice(-6)}`,
        metadata: { campaignId: campaign._id, ...fundingMeta },
      });
    } catch (txErr) {
      logger.warn(`Boost payment transaction log failed for ${campaign._id}: ${txErr.message}`);
    }

    const updatedBalance = paymentMethod === "earnings" ? await getCreatorEarningsBalance(req.user.id) : null;

    logger.info(`Boost campaign paid (${paymentMethod}): ${campaign._id} by user ${req.user.id}`);
    return res.json({
      success: true,
      message:
        paymentMethod === "earnings"
          ? "Boost paid using your earnings. Campaign is now active."
          : "Payment successful. Campaign is now active.",
      campaign,
      paymentMethod,
      earningsBalance: updatedBalance,
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// POST /api/boost/:campaignId/verify-payment - Verify payment for campaign
// =====================
// NOTE: In production, this would be called by a verified payment-provider callback
// with a secret token/hook. For security, only admin can directly activate campaigns.
// Ordinary users cannot activate campaigns through this endpoint.
export const verifyBoostPayment = async (req, res, next) => {
  try {
    const campaign = await BoostCampaign.findOne({
      _id: req.params.campaignId,
      advertiser: req.user.id,
    });
    if (!campaign) {
      return res.status(404).json({ success: false, message: "Campaign not found." });
    }
    if (campaign.status === "active") {
      return res.status(400).json({ success: false, message: "Campaign already active." });
    }
    if (campaign.status === "completed" || campaign.status === "cancelled" || campaign.status === "refunded") {
      return res.status(400).json({ success: false, message: "Campaign cannot be activated." });
    }

    // Security: Only allow activation if user is admin
    // In production, payment-provider callbacks would use a secret token/hash validation
    if (req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Only admin can verify boost payment." });
    }

    // Verify payment - mark as activated when payment is confirmed
    campaign.status = "active";
    await campaign.save();

    // Mark post as boosted
    const post = await Post.findById(campaign.post);
    if (post && post.user.toString() === campaign.advertiser.toString()) {
      post.isBoosted = true;
      post.boostCampaign = campaign._id;
      await post.save();
    }

    logger.info(`Boost payment verified (admin): ${campaign._id} activated`);

    return res.json({
      success: true,
      message: "Payment verified - campaign activated.",
      campaign,
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// GET /api/boost/:campaignId - Get specific campaign
// =====================
export const getBoostCampaignById = async (req, res, next) => {
  try {
    const campaign = await BoostCampaign.findOne({
      _id: req.params.campaignId,
      advertiser: req.user.id,
    })
      .populate("post", "content user isBoosted isSponsored")
      .lean();

    if (!campaign) {
      return res.status(404).json({ success: false, message: "Campaign not found." });
    }

    // Get ad impressions for this campaign's post
    const adImps = await AdImpression.find({
      post: campaign.post?._id,
    })
      .sort({ createdAt: -1 })
      .limit(100);

    const validImps = adImps.filter((imp) => imp.providerStatus === "valid");

    return res.json({
      success: true,
      campaign: {
        ...campaign,
        // Delivery stats
        totalImpressions: adImps.length,
        validImpressions: validImps.length,
        // Effective spend calculation
        // $0.29/day allocated; spending tracked via impressions/cost
        effectiveSpent: campaign.spent,
        remainingBudget: Math.max(0, campaign.budget - campaign.spent),
        progressPercent:
          campaign.budget > 0 ? Math.round((campaign.spent / campaign.budget) * 100) : 0,
        isActive: campaign.status === "active" && new Date() < campaign.endDate,
        isPendingPayment: campaign.status === "pending_payment",
        isExpired: new Date() > campaign.endDate,
        // Duration info
        durationDays:
          campaign.durationDays ||
          Math.max(1, Math.round((new Date(campaign.endDate) - new Date(campaign.startDate)) / (24 * 60 * 60 * 1000)) || 1),
        startDate: campaign.startDate,
        endDate: campaign.endDate,
      },
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// POST /api/boost/:campaignId/increment-spend - Increment campaign spend
// Called when an ad impression is delivered for this boosted post
// =====================
export const incrementSpend = async (req, res, next) => {
  try {
    const { campaignId, impressionCost } = req.body;
    const advertiserId = req.user.id;

    // Validate campaign ownership
    const campaign = await BoostCampaign.findOne({
      _id: campaignId,
      advertiser: advertiserId,
    });
    if (!campaign) {
      return res.status(404).json({ success: false, message: "Campaign not found." });
    }
    // Only active campaigns may spend budget; pending_payment campaigns must not receive impressions or spend
    if (campaign.status !== "active") {
      return res.status(400).json({ success: false, message: "Campaign is not active. Payment must be verified first." });
    }

    // Check budget remaining
    const remaining = campaign.budget - campaign.spent;
    if (impressionCost > remaining) {
      // Campaign budget exceeded - mark as complete
      campaign.status = "completed";
      campaign.refundAmount = 0; // No refund if budget spent
      await campaign.save();

      // Mark post as no longer boosted
      const post = await Post.findById(campaign.post);
      if (post && post.user.toString() === advertiserId) {
        post.isBoosted = false;
        post.boostCampaign = null;
        await post.save();
      }

      return res.json({
        success: true,
        message: "Budget exceeded - campaign completed.",
        campaignStatus: "completed",
        budgetExceeded: true,
        remainingBudget: 0,
      });
    }

    // Increment spend
    campaign.spent += impressionCost;
    await campaign.save();

    // Check if campaign duration ended
    if (new Date() > campaign.endDate) {
      campaign.status = "completed";
      await campaign.save();

      const post = await Post.findById(campaign.post);
      if (post && post.user.toString() === advertiserId) {
        post.isBoosted = false;
        post.boostCampaign = null;
        await post.save();
      }
    }

    logger.info(
      `Boost spend incremented: ${campaign._id} +$${impressionCost} (total: $${campaign.spent})`
    );

    return res.json({
      success: true,
      message: "Spending incremented.",
      campaignStatus: campaign.status,
      spent: campaign.spent,
      remainingBudget: Math.max(0, campaign.budget - campaign.spent),
      progressPercent:
        campaign.budget > 0 ? Math.round((campaign.spent / campaign.budget) * 100) : 0,
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// POST /api/boost/:campaignId/cancel - Cancel campaign
// =====================
export const cancelBoostCampaign = async (req, res, next) => {
  try {
    const campaign = await BoostCampaign.findOne({
      _id: req.params.campaignId,
      advertiser: req.user.id,
    });
    if (!campaign) {
      return res.status(404).json({ success: false, message: "Campaign not found." });
    }
    if (campaign.status === "cancelled" || campaign.status === "refunded") {
      return res.status(400).json({ success: false, message: "Campaign already cancelled." });
    }

    // Calculate unused eligible balance
    // Only refund amount NOT already consumed by valid campaign delivery
    // For pending_payment campaigns, full budget can be refunded
    const unused = campaign.status === "pending_payment" ? campaign.budget : campaign.budget - campaign.spent;
    const refundAmount = unused > 0 ? unused : 0;

    campaign.status = "cancelled";
    campaign.refundAmount = refundAmount;
    await campaign.save();

    // Mark post as no longer boosted
    const post = await Post.findById(campaign.post);
    if (post && post.user.toString() === req.user.id) {
      post.isBoosted = false;
      post.boostCampaign = null;
      await post.save();
    }

    // Record refund transaction
    if (refundAmount > 0) {
      const originalPayment = await Transaction.findOne({
        user: req.user.id,
        type: "boost_payment",
        reference: campaign._id.toString(),
        status: "completed",
      }).lean();
      const fundingSource = originalPayment?.metadata?.fundingSource || null;
      await Transaction.create({
        user: req.user.id,
        type: "boost_refund",
        amount: refundAmount,
        currency: "USD",
        status: "completed",
        reference: campaign._id.toString(),
        sourceType: "BoostCampaign",
        description: `Boost campaign refund - ${String(campaign.post).slice(-6)}`,
        metadata: {
          campaignId: campaign._id,
          refundAmount,
          originalBudget: campaign.budget,
          spent: campaign.spent,
          ...(fundingSource ? { fundingSource } : {}),
        },
      });
    }

    logger.info(
      `Boost campaign cancelled: ${campaign._id} refund=$${refundAmount} spent=$${campaign.spent}`
    );

    return res.json({
      success: true,
      message: "Campaign cancelled.",
      refundAmount,
      originalBudget: campaign.budget,
      spent: campaign.spent,
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// GET /api/boost/stats - Get boost statistics
// =====================
export const getBoostStats = async (req, res, next) => {
  try {
    const campaigns = await BoostCampaign.find({ advertiser: req.user.id });

    // Calculate totals
    const totalBudget = campaigns.reduce((sum, c) => sum + c.budget, 0);
    const totalSpent = campaigns.reduce((sum, c) => sum + c.spent, 0);
    const totalRefunded = campaigns.reduce((sum, c) => sum + (c.refundAmount || 0), 0);

    // Active campaigns details
    const activeCampaigns = campaigns.filter((c) => c.status === "active");

    // Aggregate impressions across all campaigns
    const allPostIds = activeCampaigns.map((c) => c.post);
    const adImpressions = await AdImpression.find({
      post: { $in: allPostIds.filter(Boolean) },
      providerStatus: "valid",
    }).lean();

    const totalImpressions = adImpressions.length;

    // Revenue allocation from finalized boost revenue
    // 90% platform, 10% reader reward pool
    const platformAllocation = totalSpent * (BOOST_CONFIG.revenueAllocation.platformPercent / 100);
    const readerRewardAllocation = totalSpent * (BOOST_CONFIG.revenueAllocation.readerRewardPoolPercent / 100);

    return res.json({
      success: true,
      stats: {
        totalCampaigns: campaigns.length,
        activeCampaigns: activeCampaigns.length,
        totalBudget,
        totalSpent,
        totalRefunded,
        remainingBudget: totalBudget - totalSpent - totalRefunded,
        totalImpressions,
        // Revenue allocation
        revenueAllocation: BOOST_CONFIG.revenueAllocation,
        platformAllocation: platformAllocation.toFixed(2),
        readerRewardPoolAllocation: readerRewardAllocation.toFixed(2),
        // Per-campaign breakdown
        campaigns: activeCampaigns.map((c) => ({
          id: c._id,
          postId: c.post?._id || c.post,
          budget: c.budget,
          spent: c.spent,
          remaining: Math.max(0, c.budget - c.spent),
          status: c.status,
          durationDays: c.durationDays,
          startDate: c.startDate,
          endDate: c.endDate,
          impressions: c.impressions || 0,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
};
