import mongoose from "mongoose";
import CreatorEarning from "../models/CreatorEarning.js";
import User from "../models/User.js";
import Post from "../models/Post.js";
import AdImpression from "../models/AdImpression.js";
import Transaction from "../models/Transaction.js";
import PostView from "../models/PostView.js";
import PlatformConfig from "../models/PlatformConfig.js";
import Wallet from "../models/Wallet.js";
import ReaderReward from "../models/ReaderReward.js";
import { logger } from "../utils/logger.js";

// Revenue allocation constants (Prompt 7 spec)
// 60% creator, 40% platform - configurable
const CREATOR_ALLOCATION_PERCENT = 60;
const PLATFORM_ALLOCATION_PERCENT = 40;

// =====================
// GET /api/earnings/me - Get current user's earnings
// =====================
export const getMyEarnings = async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = { user: req.user.id };
    if (status) filter.status = status;

    const earnings = await CreatorEarning.find(filter)
      .populate("post", "content isSponsored")
      .sort({ createdAt: -1 });

    // Calculate totals by status
    const totalFinalized = earnings
      .filter((e) => e.status === "finalized" || e.status === "paid")
      .reduce((sum, e) => sum + e.amount, 0);

    const totalPending = earnings
      .filter((e) => e.status === "pending")
      .reduce((sum, e) => sum + e.amount, 0);

    return res.json({
      success: true,
      earnings,
      summary: {
        totalFinalized,
        totalPending,
        totalAllTime: earnings.reduce((sum, e) => sum + e.amount, 0),
        count: earnings.length,
      },
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// GET /api/earnings/:earningId - Get specific earning record
// =====================
export const getEarningById = async (req, res, next) => {
  try {
    const earning = await CreatorEarning.findOne({
      _id: req.params.earningId,
      user: req.user.id,
    })
      .populate("post", "content")
      .lean();

    if (!earning) {
      return res.status(404).json({ success: false, message: "Earning not found." });
    }

    return res.json({ success: true, earning });
  } catch (err) {
    next(err);
  }
};

// =====================
// POST /api/earnings/calculate - Calculate earnings for a post
// This is the revenue calculation service
// =====================
export const calculatePostEarnings = async (req, res, next) => {
  try {
    const { postId } = req.body;
    const userId = req.user.id;

    // Validate post exists and belongs to user
    const post = await Post.findById(postId);
    if (!post || post.user.toString() !== userId) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to calculate earnings for this post.",
      });
    }

    // 1. Get qualified view count for this post
    const qualifiedViews = await PostView.countDocuments({
      post: postId,
      isQualified: true,
    });

    // 2. Get ad revenue attributable to this post
    const adImpressions = await AdImpression.find({
      post: postId,
      providerStatus: "valid",
    }).lean();

    const totalAdRevenue = adImpressions.reduce(
      (sum, imp) => sum + (imp.revenue || 0),
      0
    );

    // 3. Calculate creator earnings from ad revenue share
    // Ad revenue is split: 60% creator, 40% platform
    const creatorShareFromAds = (totalAdRevenue * CREATOR_ALLOCATION_PERCENT) / 100;

    // 4. Total creator earnings for this post (ad revenue share only)
    // View-based earnings are NOT generated; qualified views are tracked for analytics only
    const totalCreatorEarnings = creatorShareFromAds;

    // 6. Determine status
    // Earnings start as pending, get finalized when admin processes
    const status = "pending";

    // 7. Check if there's already a CreatorEarning record for this post/period
    // We'll create/one per post per calculation period
    let earningRecord = await CreatorEarning.findOne({ user: userId, post: postId }).lean();

    if (earningRecord) {
      // Update existing record
      earningRecord.amount = totalCreatorEarnings;
      earningRecord.qualifiedViews = qualifiedViews;
      earningRecord.adRevenue = totalAdRevenue;
      earningRecord.creatorShareFromAds = creatorShareFromAds;
      earningRecord.qualifiedViewCount = qualifiedViews;
      earningRecord.adImpressionCount = adImpressions.length;
      earningRecord.status = status;
      earningRecord.periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // Monthly period
      await earningRecord.save();
    } else {
      // Create new earning record
      earningRecord = await CreatorEarning.create({
        user: userId,
        post: postId,
        amount: totalCreatorEarnings,
        currency: "USD",
        status: status,
        qualifiedViews: qualifiedViews,
        adRevenue: totalAdRevenue,
        creatorShareFromAds: creatorShareFromAds,
        qualifiedViewCount: qualifiedViews,
        adImpressionCount: adImpressions.length,
        periodStart: new Date(),
        periodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });
    }

    // 8. Record transaction for the earnings
    // Only record if earnings are non-zero and status is pending/finalized
    // Creator earnings come only from finalized ad revenue share
    if (totalCreatorEarnings > 0) {
      // Check if a transaction already exists for this earning
      const existingTxn = await Transaction.findOne({
        user: userId,
        type: "earning",
        metadata: { earningId: earningRecord._id },
      });

      if (!existingTxn) {
        await Transaction.create({
          user: userId,
          type: "earning",
          amount: totalCreatorEarnings,
          currency: "USD",
          status: status,
          reference: earningRecord._id.toString(),
          description: `Creator earnings from post — ad revenue share`,
          metadata: {
            earningId: earningRecord._id,
            postId: postId._id,
            qualifiedViews: qualifiedViews,
            adRevenue: totalAdRevenue,
            creatorAllocationPercent: CREATOR_ALLOCATION_PERCENT,
          },
        });
      }
    }

    logger.info(`Earnings calculated for post ${postId._id}: ` +
      `qualifiedViews=${qualifiedViews}, ` +
      `adRevenue=$${totalAdRevenue.toFixed(2)}, ` +
      `totalCreatorEarnings=$${totalCreatorEarnings.toFixed(2)}`);

    return res.json({
      success: true,
      earning: earningRecord,
      breakdown: {
        qualifiedViews,
        totalAdRevenue: totalAdRevenue.toFixed(2),
        creatorShareFromAds: creatorShareFromAds.toFixed(2),
        totalCreatorEarnings: totalCreatorEarnings.toFixed(2),
      },
      allocation: {
        creatorPercent: CREATOR_ALLOCATION_PERCENT,
        platformPercent: PLATFORM_ALLOCATION_PERCENT,
      },
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// POST /api/earnings/finalize (admin) - Finalize pending earnings
// =====================
export const finalizeEarnings = async (req, res, next) => {
  try {
    const { earningIds } = req.body;

    if (earningIds && Array.isArray(earningIds)) {
      // Finalize specific earnings records
      const result = await CreatorEarning.updateMany(
        { _id: { $in: earningIds }, status: "pending" },
        { $set: { status: "finalized", finalizedAt: new Date() } }
      );

      // Record transactions for finalized earnings
      const finalizedEarnings = await CreatorEarning.find({
        _id: { $in: earningIds },
        status: "finalized",
      })
        .populate("user", "username")
        .populate("post", "content");

      const transactions = [];

      finalizedEarnings.forEach((earning) => {
        // Create transaction for creator share
        transactions.push({
          user: earning.user._id,
          type: "earning",
          amount: earning.amount,
          currency: "USD",
          status: "completed",
          reference: earning._id.toString(),
          description: `Finalized creator earnings — ${earning.post.content?.slice(0, 30) || "post"}`,
          metadata: {
            earningId: earning._id,
            finalized: true,
            platformAllocationPercent: PLATFORM_ALLOCATION_PERCENT,
          },
        });
      });

      // Batch create transactions
      if (transactions.length > 0) {
        await Transaction.insertMany(transactions);
      }

      return res.json({
        success: true,
        message: "Earnings finalized.",
        modifiedCount: result.modifiedCount,
        finalizedCount: finalizedEarnings.length,
      });
    } else {
      // Finalize all pending earnings (admin action)
      const result = await CreatorEarning.updateMany(
        { status: "pending" },
        { $set: { status: "finalized", finalizedAt: new Date() } }
      );

      // Record transactions for all finalized earnings
      const finalizedEarnings = await CreatorEarning.find({
        status: "finalized",
      })
        .populate("user", "username")
        .populate("post", "content");

      const transactions = [];

      finalizedEarnings.forEach((earning) => {
        transactions.push({
          user: earning.user._id,
          type: "earning",
          amount: earning.amount,
          currency: "USD",
          status: "completed",
          reference: earning._id.toString(),
          description: `Finalized creator earnings — ${earning.post.content?.slice(0, 30) || "post"}`,
          metadata: {
            earningId: earning._id,
            finalized: true,
            platformAllocationPercent: PLATFORM_ALLOCATION_PERCENT,
          },
        });
      });

      if (transactions.length > 0) {
        await Transaction.insertMany(transactions);
      }

      return res.json({
        success: true,
        message: "Earnings finalized.",
        modifiedCount: result.modifiedCount,
        finalizedCount: finalizedEarnings.length,
      });
    }
  } catch (err) {
    next(err);
  }
};

// =====================
// GET /api/earnings/views-stats - Get views chart data for my posts
// =====================
export const getMyViewsStats = async (req, res, next) => {
  try {
    const range = String(req.query.range || "7d");
    const myPosts = await Post.find({ user: req.user.id, isDeleted: false }).select("_id").lean();
    const postIds = myPosts.map((p) => p._id);
    const matchBase = { post: { $in: postIds } };

    let series = [];
    let since = new Date();
    let matchDate = {};
    if (range === "today") {
      since.setHours(0, 0, 0, 0);
      matchDate = { createdAt: { $gte: since } };
      const rows = await PostView.aggregate([
        { $match: { ...matchBase, ...matchDate } },
        { $group: { _id: { $dateToString: { format: "%Y-%m-%d %H:00", date: "$createdAt" } }, views: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]);
      const map = new Map(rows.map((d) => [d._id, d.views]));
      for (let i = 23; i >= 0; i--) {
        const d = new Date(); d.setMinutes(0, 0, 0); d.setHours(d.getHours() - i);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:00`;
        series.push({ date: String(d.getHours()).padStart(2, "0") + ":00", views: map.get(key) || 0 });
      }
    } else if (range === "month") {
      since.setDate(since.getDate() - 29);
      since.setHours(0, 0, 0, 0);
      matchDate = { createdAt: { $gte: since } };
      const rows = await PostView.aggregate([
        { $match: { ...matchBase, ...matchDate } },
        { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, views: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]);
      const map = new Map(rows.map((d) => [d._id, d.views]));
      for (let i = 29; i >= 0; i--) {
        const d = new Date(); d.setDate(d.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        series.push({ date: key.slice(5), views: map.get(key) || 0 });
      }
    } else if (range === "year") {
      const start = new Date(new Date().getFullYear(), 0, 1);
      matchDate = { createdAt: { $gte: start } };
      const rows = await PostView.aggregate([
        { $match: { ...matchBase, ...matchDate } },
        { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, views: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]);
      const map = new Map(rows.map((d) => [d._id, d.views]));
      const y = new Date().getFullYear();
      for (let m = 1; m <= 12; m++) {
        const key = `${y}-${String(m).padStart(2, "0")}`;
        series.push({ date: key.slice(5), views: map.get(key) || 0 });
      }
    } else {
      since.setDate(since.getDate() - 6);
      since.setHours(0, 0, 0, 0);
      matchDate = { createdAt: { $gte: since } };
      const rows = await PostView.aggregate([
        { $match: { ...matchBase, ...matchDate } },
        { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, views: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]);
      const map = new Map(rows.map((d) => [d._id, d.views]));
      for (let i = 6; i >= 0; i--) {
        const d = new Date(); d.setDate(d.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        series.push({ date: key.slice(5), views: map.get(key) || 0 });
      }
    }

    const totalViews = await PostView.countDocuments({ ...matchBase, ...matchDate });
    const totalAllTime = await PostView.countDocuments(matchBase);
    return res.json({ success: true, range, totalViews, totalAllTime, series });
  } catch (err) {
    next(err);
  }
};

// =====================
// GET /api/earnings/dashboard - Get earnings dashboard data
// =====================
export const getEarningsDashboard = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    // Get all earnings for this user with post population
    const earnings = await CreatorEarning.find({ user: req.user.id })
      .populate("post", "content isSponsored likesCount commentsCount repostsCount viewsCount")
      .sort({ createdAt: -1 })
      .limit(limitNum)
      .skip(skip);

    const total = await CreatorEarning.countDocuments({ user: req.user.id });

    // Calculate summary stats
    const finalizedEarnings = await CreatorEarning.findOne({
      user: req.user.id,
      status: "finalized",
    });

    const pendingEarnings = await CreatorEarning.findOne({
      user: req.user.id,
      status: "pending",
    });

    // Get qualified view totals across all posts
    const viewStats = await PostView.aggregate([
      { $match: { user: req.user.id, isQualified: true } },
      {
        $group: {
          _id: null,
          totalQualifiedViews: { $sum: 1 },
        },
      },
    ])[0];

    // Realtime estimated earnings preview (based on actual post views + admin ad config)
    let cfg = await PlatformConfig.findOne({ key: "platform" }).lean();
    if (!cfg) cfg = { adPayPer100kViewsUsd: 1, creatorSharePercent: 60, platformSharePercent: 40 };
    const adPayPer100kViewsUsd = Number(cfg.adPayPer100kViewsUsd ?? 1);
    const creatorSharePercent = Number(cfg.creatorSharePercent ?? 60);
    const perViewUsd = adPayPer100kViewsUsd / 100000;
    const myPosts = await Post.find({ user: req.user.id, isDeleted: false }).select("viewsCount isSponsored content createdAt").lean();
    const totalPostViews = myPosts.reduce((sum, p) => sum + (p.viewsCount || 0), 0);
    const sponsoredViews = myPosts.filter((p) => p.isSponsored).reduce((sum, p) => sum + (p.viewsCount || 0), 0);
    const grossAdRevenue = totalPostViews * perViewUsd;
    const estimatedEarningsGross = grossAdRevenue * (creatorSharePercent / 100);

    // Deduct earnings already used to pay for boosts (so balance updates after confirmation)
    const spentAgg = await Transaction.aggregate([
      { $match: { user: new mongoose.Types.ObjectId(String(req.user.id)), type: "boost_payment", status: "completed", "metadata.fundingSource": "earnings" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]);
    const refundAgg = await Transaction.aggregate([
      { $match: { user: new mongoose.Types.ObjectId(String(req.user.id)), type: "boost_refund", status: "completed", "metadata.fundingSource": "earnings" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]);
    const earningsBoostSpent = Math.max(0, Number(spentAgg?.[0]?.total || 0) - Number(refundAgg?.[0]?.total || 0));
    const estimatedEarnings = Math.max(0, estimatedEarningsGross - earningsBoostSpent);
    const availableEarnings = estimatedEarnings;

    const wallet = await Wallet.findOne({ user: req.user.id }).lean();
    const readerRewardBalance = Number(wallet?.reader?.balance || 0);
    const readerRewardsTotalAwarded = Number(wallet?.reader?.totalAwarded || 0);
    const availableRewards = await ReaderReward.find({ user: req.user.id, status: "available" })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    const creatorPerViewUsd = perViewUsd * (creatorSharePercent / 100);
    const postIds = myPosts.map((p) => p._id);
    const dailyHistoryRows = postIds.length
      ? await PostView.aggregate([
          { $match: { post: { $in: postIds } } },
          {
            $group: {
              _id: {
                day: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                post: "$post",
              },
              views: { $sum: 1 },
            },
          },
          { $sort: { "_id.day": -1, views: -1 } },
          { $limit: 100 },
        ])
      : [];

    const postMeta = new Map(myPosts.map((p) => [String(p._id), { content: p.content || "" }]));
    const dailyEarningsHistory = dailyHistoryRows.map((row) => {
      const postId = String(row._id.post);
      const views = Number(row.views || 0);
      const gross = views * creatorPerViewUsd;
      return {
        date: row._id.day,
        postId,
        postContent: postMeta.get(postId)?.content || "",
        views,
        grossEstimatedEarnings: gross,
        estimatedEarnings: gross,
      };
    });

    const boostDeductionTxns = await Transaction.find({
      user: req.user.id,
      type: { $in: ["boost_payment", "boost_refund"] },
      status: "completed",
      "metadata.fundingSource": "earnings",
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const boostDeductionHistory = boostDeductionTxns.map((tx) => ({
      date: new Date(tx.createdAt).toISOString().slice(0, 10),
      createdAt: tx.createdAt,
      type: tx.type,
      amount: Number(tx.amount || 0),
      description: tx.description || (tx.type === "boost_refund" ? "Boost refund to earnings" : "Boost paid from earnings"),
      reference: tx.reference || "",
    }));

    const WithdrawalRequest = (await import("../models/WithdrawalRequest.js")).default;
    const userWithdrawals = await WithdrawalRequest.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(50).lean();
    const completedWithdrawn = userWithdrawals
      .filter((w) => w.status === "completed")
      .reduce((sum, w) => sum + Number(w.amount || 0), 0);
    const pendingWithdrawn = userWithdrawals
      .filter((w) => w.status === "pending" || w.status === "processing")
      .reduce((sum, w) => sum + Number(w.amount || 0), 0);
    const availableAfterWithdrawals = Math.max(0, Math.round((Number(estimatedEarnings || 0) + Number(readerRewardBalance || 0) - completedWithdrawn - pendingWithdrawn) * 100) / 100);

    return res.json({
      success: true,
      dashboard: {
        // Summary balances
        totalFinalized: finalizedEarnings?.total || 0,
        totalPending: pendingEarnings?.total || 0,
        totalAvailable: availableAfterWithdrawals, // Available after completed/pending withdrawals
        totalAllTime: earnings.reduce((sum, e) => sum + e.amount, 0),
        readerRewardBalance,
        readerRewardsTotalAwarded,
        availableRewards,
        completedWithdrawn,
        pendingWithdrawn,
        availableAfterWithdrawals,
        withdrawalHistory: userWithdrawals.map((w) => ({
          _id: w._id,
          amount: w.amount,
          currency: w.currency || "USD",
          status: w.status,
          createdAt: w.createdAt,
          processedAt: w.processedAt,
          failureReason: w.failureReason || "",
        })),

        // Realtime preview (views-based)
        estimatedEarnings,
        estimatedEarningsGross,
        earningsBoostSpent,
        availableEarnings,
        estimatedRatePerView: perViewUsd * (creatorSharePercent / 100),
        grossAdRevenue,
        adPayPer100kViewsUsd,
        creatorSharePercent,
        platformSharePercent: Number(cfg.platformSharePercent ?? 40),
        totalPostViews,
        sponsoredViews,

        // Breakdown by status
        breakdown: {
          pending: {
            count: pendingEarnings?.count || 0,
            amount: pendingEarnings?.total || 0,
            label: "Pending",
            description: "Calculated but not yet finalized",
          },
          finalized: {
            count: finalizedEarnings?.count || 0,
            amount: finalizedEarnings?.total || 0,
            label: "Finalized",
            description: "Ready for payout after reconciliation",
          },
        },

        // View statistics
        viewStats: {
          totalQualifiedViews: viewStats?.totalQualifiedViews || 0,
        },

        // Pagination
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),

        // Individual earnings records
        earnings,

        // Realtime daily earning history (per post/day, based on actual post views)
        dailyEarningsHistory,
        boostDeductionHistory,
      },
    });
  } catch (err) {
    next(err);
  }
};