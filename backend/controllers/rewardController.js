import ReaderReward from "../models/ReaderReward.js";
import ReaderMission from "../models/ReaderMission.js";
import BoostCampaign from "../models/BoostCampaign.js";
import User from "../models/User.js";
import Wallet from "../models/Wallet.js";
import Transaction from "../models/Transaction.js";
import CreatorEarning from "../models/CreatorEarning.js";
import AdImpression from "../models/AdImpression.js";
import Post from "../models/Post.js";
import { logger } from "../utils/logger.js";

// Reward pool configuration
const REWARD_POOL_CONFIG = {
  // 10% of eligible finalized Boost revenue funds the pool
  poolPercent: 10,
  // Reward distribution is configurable per period
  // Per-activity base amount (adjusted from actual pool funds)
  baseRewardAmount: 0.01, // $0.01 base — actual amount varies by pool funding
  // Payout minimum
  minimumPayout: 1.00, // $1 minimum for withdrawal
  // Pool tracking
  trackAllocations: true,
};

// =====================
// GET /api/rewards/me - Get current user's rewards
// =====================
export const getMyRewards = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter = { user: req.user.id };
    if (status) filter.status = status;

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const rewards = await ReaderReward.find(filter)
      .populate("mission", "activitiesCount completed rewardClaimed periodStart periodEnd")
      .sort({ createdAt: -1 })
      .limit(limitNum)
      .skip(skip);

    const total = await ReaderReward.countDocuments(filter);

    // Calculate summary
    const totalEarned = rewards.reduce((sum, r) => sum + r.amount, 0);
    const totalPending = rewards
      .filter((r) => r.status === "pending")
      .reduce((sum, r) => sum + r.amount, 0);
    const totalAvailable = rewards
      .filter((r) => r.status === "available")
      .reduce((sum, r) => sum + r.amount, 0);
    const totalProcessing = rewards
      .filter((r) => r.status === "processing")
      .reduce((sum, r) => sum + r.amount, 0);
    const totalPaid = rewards
      .filter((r) => r.status === "paid")
      .reduce((sum, r) => sum + r.amount, 0);

    return res.json({
      success: true,
      rewards,
      summary: {
        totalEarned,
        totalPending,
        totalAvailable,
        totalProcessing,
        totalPaid,
        totalCount: rewards.length,
        pendingCount: rewards.filter((r) => r.status === "pending").length,
        availableCount: rewards.filter((r) => r.status === "available").length,
        processingCount: rewards.filter((r) => r.status === "processing").length,
        paidCount: rewards.filter((r) => r.status === "paid").length,
      },
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// POST /api/rewards/:rewardId/claim - Claim a specific reward
// =====================
export const claimReward = async (req, res, next) => {
  try {
    const reward = await ReaderReward.findOne({
      _id: req.params.rewardId,
      user: req.user.id,
    });

    if (!reward) {
      return res.status(404).json({ success: false, message: "Reward not found." });
    }

    if (reward.status !== "pending") {
      return res.status(400).json({ success: false, message: "Reward already processed." });
    }

    // Check minimum payout threshold
    if (reward.amount < REWARD_POOL_CONFIG.minimumPayout && reward.status === "pending") {
      // Still allow claiming, but note minimum for withdrawal
      return res.json({
        success: true,
        message: "Reward recorded as claimed. Minimum payout threshold applies for withdrawal.",
        reward,
        minimumPayout: REWARD_POOL_CONFIG.minimumPayout,
        belowThreshold: reward.amount < REWARD_POOL_CONFIG.minimumPayout,
      });
    }

    // Update reward status: claiming moves to available, not paid
    // Transaction was already created during internal claim (mission reward)
    // Only update status, do not create duplicate transaction
    reward.status = "available";
    await reward.save();

    logger.info(`Reader reward claimed: ${reward.amount} USD to user ${req.user.id} (status: available)`);

    return res.json({
      success: true,
      message: "Reward claimed - status set to available. Payout requires separate verification.",
      reward,
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// POST /api/rewards/:rewardId/payout - Process reward payout
// =====================
// NOTE: In production, this would be called by a verified payout-provider callback
// with a secret token/hook. For security, only admin can directly process payouts.
// Ordinary users cannot mark their own rewards as paid.
export const processRewardPayout = async (req, res, next) => {
  try {
    const reward = await ReaderReward.findOne({
      _id: req.params.rewardId,
      user: req.user.id,
    });

    if (!reward) {
      return res.status(404).json({ success: false, message: "Reward not found." });
    }

    // Security: Only allow payout if user is admin
    // In production, payout-provider callbacks would use a secret token/hash validation
    if (req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Only admin can process reward payout." });
    }

    if (reward.status !== "available") {
      return res.status(400).json({ success: false, message: "Reward is not in available state for payout." });
    }

    // Check minimum payout threshold
    if (reward.amount < REWARD_POOL_CONFIG.minimumPayout) {
      return res.status(400).json({ success: false, message: `Reward amount $${reward.amount} is below minimum payout threshold of $${REWARD_POOL_CONFIG.minimumPayout}.` });
    }

    // Mark reward as processing payout
    reward.status = "processing";
    reward.paidAt = new Date();
    await reward.save();

    // Record transaction for payout
    await Transaction.create({
      user: req.user.id,
      type: "reward_payout",
      amount: reward.amount,
      currency: "USD",
      status: "processing",
      reference: reward._id.toString(),
      description: `Reader mission reward payout — ${reward.amount} USD`,
      metadata: {
        rewardId: reward._id,
        missionId: reward.mission ? reward.mission._id : null,
        fundedFrom: "reader_reward_pool",
      },
    });

    logger.info(`Reader reward payout started (admin): ${reward.amount} USD to user ${req.user.id} (status: processing)`);

    return res.json({
      success: true,
      message: "Reward payout initiated - status set to processing.",
      reward,
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// GET /api/rewards/pool-status - Get reward pool status (admin)
// =====================
export const getPoolStatus = async (req, res, next) => {
  try {
    // Calculate total funded from actual verified/finalized Boost campaign revenue.
    // Only include campaigns with status "active" (payment verified) or "completed"
    // (budget fully spent). Exclude: pending_payment, cancelled, refunded, and any
    // other unfinalized statuses — consistent with the pool creation funding source.
    const validCampaigns = await BoostCampaign.find({
      status: { $in: ["active", "completed"] }
    }).lean();

    const totalBoostRevenue = validCampaigns.reduce(
      (sum, camp) => sum + (camp.budget || camp.spent || 0),
      0
    );

    const totalFunded = totalBoostRevenue > 0
      ? (totalBoostRevenue * REWARD_POOL_CONFIG.poolPercent) / 100
      : 0;

    // Calculate total distributed from rewards
    const totalDistributed = await ReaderReward.aggregate([
      { $match: { status: "paid" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ])[0];

    // Calculate total pending
    const totalPending = await ReaderReward.aggregate([
      { $match: { status: "pending" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ])[0];

    // Calculate total available (claimed but not yet paid out)
    const totalAvailable = await ReaderReward.aggregate([
      { $match: { status: "available" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ])[0];

    // Calculate total processing (payout in progress)
    const totalProcessing = await ReaderReward.aggregate([
      { $match: { status: "processing" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ])[0];

    // Get current mission stats for active users
    const activeMissions = await ReaderMission.countDocuments({
      completed: true,
      rewardClaimed: true,
    });

    const poolStatus = {
      fundedFrom: "10% of finalized Boost revenue",
      totalFunded: totalFunded.toFixed(2),
      totalDistributed: totalDistributed?.total ? totalDistributed.total.toFixed(2) : "0.00",
      totalPending: totalPending?.total ? totalPending.total.toFixed(2) : "0.00",
      totalAvailable: totalAvailable?.total ? totalAvailable.total.toFixed(2) : "0.00",
      totalProcessing: totalProcessing?.total ? totalProcessing.total.toFixed(2) : "0.00",
      utilizationPercent:
        totalFunded > 0
          ? ((totalDistributed?.total || 0) / totalFunded) * 100
          : 0,
      activeMissionsToday: activeMissions,
      poolConfig: REWARD_POOL_CONFIG,
    };

    return res.json({
      success: true,
      poolStatus,
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// GET /api/rewards/eligible-activities - Get eligible activities and counts
// =====================
export const getEligibleActivities = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { start, end } = getCurrentPeriod();

    // Get activities from the current period
    const mission = await ReaderMission.findOne({
      user: userId,
      periodStart: start,
      periodEnd: end,
    });

    // Get like counts
    const likesCount = await Like.countDocuments({
      user: userId,
      createdAt: { $gte: start },
    });

    // Get comment counts
    const commentsCount = await Comment.countDocuments({
      user: userId,
      createdAt: { $gte: start },
    });

    // Get repost counts
    const repostsCount = await Repost.countDocuments({
      user: userId,
      createdAt: { $gte: start },
    });

    return res.json({
      success: true,
      eligibleActivities: {
        currentPeriod: mission
          ? {
              activitiesCount: mission.activitiesCount,
              targetMin: mission.targetMin,
              targetMax: mission.targetMax,
              remaining: Math.max(0, mission.targetMax - mission.activitiesCount),
            }
          : {
              activitiesCount: 0,
              targetMin: MISSION_RULES.minActivities,
              targetMax: MISSION_RULES.maxActivities,
              remaining: MISSION_RULES.maxActivities,
            },
        activityBreakdown: {
          likes: likesCount,
          comments: commentsCount,
          reposts: repostsCount,
          total: likesCount + commentsCount + repostsCount,
        },
        rules: MISSION_RULES,
      },
    });
  } catch (err) {
    next(err);
  }
};

// Helper: Get current billing period dates
function getCurrentPeriod() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
}