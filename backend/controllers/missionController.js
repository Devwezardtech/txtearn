import mongoose from "mongoose";
import ReaderMission from "../models/ReaderMission.js";
import ReaderReward from "../models/ReaderReward.js";
import RewardPool from "../models/RewardPool.js";
import BoostCampaign from "../models/BoostCampaign.js";
import Post from "../models/Post.js";
import Like from "../models/Like.js";
import Comment from "../models/Comment.js";
import Repost from "../models/Repost.js";
import User from "../models/User.js";
import Wallet from "../models/Wallet.js";
import Transaction from "../models/Transaction.js";
import AdImpression from "../models/AdImpression.js";
import { logger } from "../utils/logger.js";

// Activity types and their reward eligibility
const ACTIVITY_TYPES = {
  READ: "read",
  LIKE: "like",
  COMMENT: "comment",
  REPOST: "repost",
  PUBLISH: "publish",
};

// Qualification rules (Prompt 8 approved)
const MISSION_RULES = {
  // Daily limits
  minActivities: 100, // Minimum valid activities per day to complete mission
  maxActivities: 100, // Maximum counted activities per rolling 24h
  // Reward funding: 10% of eligible finalized Boost revenue
  rewardPoolPercent: 10,
  // Per-activity base amount (adjusted from actual pool funds)
  baseRewardPerActivity: 0.01, // $0.01 base — actual amount varies by pool funding
  // Anti-abuse
  maxSameAction24h: 20, // Max same action (e.g. likes) per 24h per user
  // Duplicate detection window
  duplicateWindowMs: 24 * 60 * 60 * 1000, // 24 hours
};

// =====================
// GET /api/missions/me - Get current user's mission
// =====================
export const getMyMission = async (req, res, next) => {
  try {
    const { start, end } = getCurrentPeriod();
    let mission = await ReaderMission.findOne({
      user: req.user.id,
      periodStart: start,
      periodEnd: end,
    });
    if (!mission) {
      mission = await ReaderMission.create({
        user: req.user.id,
        periodStart: start,
        periodEnd: end,
        activitiesCount: 0,
        targetMin: MISSION_RULES.minActivities,
        targetMax: MISSION_RULES.maxActivities,
      });
    }
    return res.json({ success: true, mission });
  } catch (err) {
    next(err);
  }
};

// =====================
// GET /api/missions/me/progress - Get mission progress
// =====================
export const getMissionProgress = async (req, res, next) => {
  try {
    const { start, end } = getCurrentPeriod();
    const mission = await ReaderMission.findOne({
      user: req.user.id,
      periodStart: start,
      periodEnd: end,
    });

    if (!mission) {
      return res.json({
        success: true,
        activitiesCount: 0,
        targetMin: MISSION_RULES.minActivities,
        targetMax: MISSION_RULES.maxActivities,
        completed: false,
        rewardClaimed: false,
      });
    }

    // Keep targets in sync with current rules
    const targetMin = MISSION_RULES.minActivities;
    const targetMax = MISSION_RULES.maxActivities;
    const completed = mission.activitiesCount >= targetMin;
    const canClaimReward = completed && !mission.rewardClaimed;

    return res.json({
      success: true,
      activitiesCount: mission.activitiesCount,
      targetMin,
      targetMax,
      completed,
      remaining: Math.max(0, targetMax - mission.activitiesCount),
      rewardClaimed: mission.rewardClaimed,
      canClaimReward,
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// GET /api/missions/me/activities - Get eligible activities and counts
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

// =====================
// POST /api/missions/activity - Record a mission activity
// Valid activity types: read, like, comment, repost, publish
// Duplicate detection and anti-abuse included
// =====================
export const recordActivity = async (req, res, next) => {
  try {
    const { activityType, targetId, metadata } = req.body;
    const userId = req.user.id;

    // Validate activity type
    if (!ACTIVITY_TYPES[activityType]) {
      return res.status(400).json({
        success: false,
        message: "Invalid activity type.",
        validTypes: Object.values(ACTIVITY_TYPES),
      });
    }

    const { start, end } = getCurrentPeriod();

    // Find or create mission for current period
    let mission = await ReaderMission.findOne({
      user: userId,
      periodStart: start,
      periodEnd: end,
    });
    if (!mission) {
      mission = await ReaderMission.create({
        user: userId,
        periodStart: start,
        periodEnd: end,
        activitiesCount: 0,
        targetMin: MISSION_RULES.minActivities,
        targetMax: MISSION_RULES.maxActivities,
      });
    }

    // Check daily maximum
    if (mission.activitiesCount >= MISSION_RULES.maxActivities) {
      return res.status(400).json({
        success: false,
        message: "Daily activity maximum reached.",
      });
    }

    // Anti-abuse: check same action limits
    if (activityType === ACTIVITY_TYPES.LIKE) {
      const sameActionCount = await Like.countDocuments({
        user: userId,
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      });
      if (sameActionCount >= MISSION_RULES.maxSameAction24h) {
        return res.status(400).json({
          success: false,
          message: "Like activity maximum reached for 24 hours.",
        });
      }
    }

    if (activityType === ACTIVITY_TYPES.COMMENT) {
      const sameActionCount = await Comment.countDocuments({
        user: userId,
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      });
      if (sameActionCount >= MISSION_RULES.maxSameAction24h) {
        return res.status(400).json({
          success: false,
          message: "Comment activity maximum reached for 24 hours.",
        });
      }
    }

    if (activityType === ACTIVITY_TYPES.REPOST) {
      const sameActionCount = await Repost.countDocuments({
        user: userId,
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      });
      if (sameActionCount >= MISSION_RULES.maxSameAction24h) {
        return res.status(400).json({
          success: false,
          message: "Repost activity maximum reached for 24 hours.",
        });
      }
    }

    // Duplicate detection: check if this exact activity already counted
    let isDuplicate = false;

    if (activityType === ACTIVITY_TYPES.LIKE) {
      isDuplicate = await Like.findOne({ user: userId, post: targetId })
        .select("_id")
        .lean();
    } else if (activityType === ACTIVITY_TYPES.COMMENT) {
      isDuplicate = await Comment.findOne({
        user: userId,
        post: targetId,
      })
        .select("_id")
        .lean();
    } else if (activityType === ACTIVITY_TYPES.REPOST) {
      isDuplicate = await Repost.findOne({ user: userId, post: targetId })
        .select("_id")
        .lean();
    }

    if (isDuplicate) {
      return res.json({
        success: true,
        message: "Activity already counted (duplicate prevented).",
        mission,
        isDuplicate: true,
      });
    }

    // Record the activity based on type
    let activityRecord = null;

    if (activityType === ACTIVITY_TYPES.LIKE) {
      activityRecord = await Like.create({ user: userId, post: targetId });
    } else if (activityType === ACTIVITY_TYPES.COMMENT) {
      // Check if post exists and is not deleted
      const post = await Post.findById(targetId);
      if (!post || post.isDeleted) {
        return res.status(404).json({ success: false, message: "Post not found." });
      }
      activityRecord = await Comment.create({
        post: targetId,
        user: userId,
        content: metadata?.content || " ",
      });
    } else if (activityType === ACTIVITY_TYPES.REPOST) {
      const post = await Post.findById(targetId);
      if (!post || post.isDeleted) {
        return res.status(404).json({ success: false, message: "Post not found." });
      }
      // Check if user already reposted this post
      const existingRepost = await Repost.findOne({ user: userId, post: targetId });
      if (existingRepost) {
        return res.json({
          success: true,
          message: "Already reposted.",
          mission,
          isDuplicate: true,
        });
      }
      activityRecord = await Repost.create({ user: userId, post: targetId });
    } else if (activityType === ACTIVITY_TYPES.PUBLISH) {
      // Publishing eligible post - check if post exists and belongs to user
      // For reader missions, publishing means creating a post that can be counted
      // This is more for creators; readers get credit for discovering/reading
      return res.status(403).json({
        success: false,
        message: "Publish activity available to post creators.",
      });
    } else if (activityType === ACTIVITY_TYPES.READ) {
      // Reading a post - track post view for qualification
      // Already handled by viewController; just count here
      activityRecord = { noted: "read", post: targetId };
    }

    // Update mission activities count
    mission.activitiesCount += 1;
    if (mission.activitiesCount >= mission.targetMin) mission.completed = true;
    await mission.save();

    // Attempt reward calculation (if mission just completed)
    let reward = null;
    if (mission.completed && !mission.rewardClaimed) {
      reward = await claimMissionRewardInternal(mission, userId);
    }

    return res.json({
      success: true,
      message: "Activity recorded.",
      mission,
      isDuplicate,
      reward,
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

export async function incrementMissionActivity(userId) {
  try {
    if (!userId) return;
    const { start, end } = getCurrentPeriod();
    let mission = await ReaderMission.findOne({ user: userId, periodStart: start, periodEnd: end });
    if (!mission) {
      mission = await ReaderMission.create({
        user: userId,
        periodStart: start,
        periodEnd: end,
        activitiesCount: 0,
        targetMin: MISSION_RULES.minActivities,
        targetMax: MISSION_RULES.maxActivities,
      });
    }
    // Keep mission targets in sync with current rules
    if (mission.targetMin !== MISSION_RULES.minActivities) mission.targetMin = MISSION_RULES.minActivities;
    if (mission.targetMax !== MISSION_RULES.maxActivities) mission.targetMax = MISSION_RULES.maxActivities;

    if (mission.activitiesCount >= MISSION_RULES.maxActivities) {
      if (mission.activitiesCount >= MISSION_RULES.minActivities) mission.completed = true;
      await mission.save();
      return mission;
    }
    mission.activitiesCount += 1;
    if (mission.activitiesCount >= MISSION_RULES.minActivities) mission.completed = true;
    await mission.save();

    // Auto-claim reward when mission completes (idempotent via rewardClaimed flag)
    if (mission.completed && !mission.rewardClaimed) {
      try {
        await claimMissionRewardInternal(mission, userId);
      } catch (e) {
        // do not block activity tracking
      }
    }
    return mission;
  } catch (err) {
    logger.error("incrementMissionActivity error:", err?.message || err);
    return null;
  }
}

// Helper: Claim mission reward from funded pool
// Creates reward with "available" status and credits reader wallet.
// Uses Mongo transaction when supported; falls back for standalone Mongo (local dev).
export async function claimMissionRewardInternal(mission, userId) {
  const isTxUnsupported = (err) => {
    const msg = String(err?.message || "");
    return err?.code === 20 || err?.codeName === "IllegalOperation" || msg.includes("Transaction numbers are only allowed");
  };

  const runClaim = async (session = null) => {
    const q = (query) => (session ? query.session(session) : query);
    const saveOpts = session ? { session } : undefined;
    const createOpts = session ? { session } : undefined;
    const createDoc = async (Model, doc) => {
      if (session) {
        const r = await Model.create([doc], createOpts);
        return r[0];
      }
      return await Model.create(doc);
    };

    // Idempotency: if already claimed/reward exists, return existing reward
    const existingReward = await q(ReaderReward.findOne({ mission: mission._id, user: userId }));
    if (existingReward) {
      if (!mission.rewardClaimed) {
        mission.rewardClaimed = true;
        await mission.save(saveOpts);
      }
      return existingReward;
    }

    const periodStart = getCurrentPeriod().start;
    const periodEnd = getCurrentPeriod().end;

    let pool = await q(RewardPool.findOne({ periodStart, periodEnd }));

    // Calculate funded amount from paid boost revenue (active/completed campaigns)
    const validCampaigns = await BoostCampaign.find({ status: { $in: ["active", "completed"] } }).lean();
    const totalBoostRevenue = validCampaigns.reduce((sum, camp) => sum + (camp.budget || camp.spent || 0), 0);
    const fundedAmount = totalBoostRevenue > 0 ? (totalBoostRevenue * MISSION_RULES.rewardPoolPercent) / 100 : 0;

    if (!pool) {
      pool = await createDoc(RewardPool, { fundedAmount, reservedAmount: 0, periodStart, periodEnd });
    } else if (Number(pool.fundedAmount || 0) !== fundedAmount) {
      pool.fundedAmount = fundedAmount;
      await pool.save(saveOpts);
    }

    const rewardAmount = MISSION_RULES.baseRewardPerActivity;
    const reservationResult = await RewardPool.findOneAndUpdate(
      { _id: pool._id, fundedAmount: { $gte: Number(pool.reservedAmount || 0) + rewardAmount } },
      { $inc: { reservedAmount: rewardAmount } },
      { new: true, ...(session ? { session } : {}) }
    );

    if (!reservationResult) {
      throw new Error(
        `Insufficient pool funds: funded $${pool.fundedAmount}, reserved $${pool.reservedAmount}, need $${rewardAmount}`
      );
    }

    const reward = await createDoc(ReaderReward, {
      user: userId,
      mission: mission._id,
      amount: rewardAmount,
      status: "available",
    });

    // Credit reader wallet balance (withdrawable reward balance)
    let wallet = await q(Wallet.findOne({ user: userId }));
    if (!wallet) {
      wallet = await createDoc(Wallet, { user: userId });
    }
    wallet.reader = wallet.reader || {};
    wallet.reader.balance = Number(wallet.reader.balance || 0) + rewardAmount;
    wallet.reader.totalAwarded = Number(wallet.reader.totalAwarded || 0) + rewardAmount;
    wallet.addTransaction({
      type: "reward",
      amount: rewardAmount,
      currency: "USD",
      status: "completed",
      reference: reward._id.toString(),
      sourceType: "ReaderReward",
      sourceId: reward._id.toString(),
      description: `Reader mission reward credited`,
      metadata: { missionId: mission._id, rewardId: reward._id },
    });
    await wallet.save(saveOpts);

    await createDoc(Transaction, {
      user: userId,
      type: "reward",
      amount: rewardAmount,
      currency: "USD",
      status: "pending",
      reference: reward._id.toString(),
      description: `Reader mission reward - ${mission.activitiesCount} activities completed`,
      metadata: {
        missionId: mission._id,
        activitiesCount: mission.activitiesCount,
        rewardId: reward._id,
        fundedFrom: "reader_reward_pool",
      },
    });

    // Mark mission as rewarded (idempotent guard)
    const claimedMission = await ReaderMission.findOneAndUpdate(
      { _id: mission._id, rewardClaimed: { $ne: true } },
      { $set: { rewardClaimed: true } },
      { new: true, ...(session ? { session } : {}) }
    );
    if (claimedMission) mission.rewardClaimed = true;
    else mission.rewardClaimed = true;

    logger.info(`Mission reward claimed: ${rewardAmount} USD for user ${userId} (mission ${mission._id})`);
    return reward;
  };

  // Try transactional path first (replica set / mongos). Fallback for standalone Mongo.
  let session;
  try {
    session = await mongoose.startSession();
    try {
      return await session.withTransaction(async () => runClaim(session));
    } catch (err) {
      if (isTxUnsupported(err)) {
        logger.warn("Mongo transactions unsupported; using non-transactional reward claim fallback.");
        return await runClaim(null);
      }
      throw err;
    } finally {
      await session.endSession();
    }
  } catch (err) {
    if (isTxUnsupported(err)) {
      // startSession/withTransaction failed due to no tx support
      try { if (session) await session.endSession(); } catch {}
      return await runClaim(null);
    }
    logger.error("Error claiming mission reward:", err?.message || err);
    return null;
  }
}

// POST /api/missions/claim-reward - Claim reward for current completed mission
export const claimReward = async (req, res, next) => {
  try {
    const { start, end } = getCurrentPeriod();
    const mission = await ReaderMission.findOne({
      user: req.user.id,
      periodStart: start,
      periodEnd: end,
    });
    if (!mission) {
      return res.status(404).json({ success: false, message: "Mission not found for current period." });
    }
    if (!mission.completed) {
      return res.status(400).json({ success: false, message: "Mission is not completed yet." });
    }
    if (mission.rewardClaimed) {
      const existing = await ReaderReward.findOne({ mission: mission._id, user: req.user.id }).sort({ createdAt: -1 });
      return res.json({ success: true, message: "Reward already claimed.", reward: existing || null, alreadyClaimed: true });
    }
    const reward = await claimMissionRewardInternal(mission, req.user.id);
    if (!reward) {
      return res.status(500).json({ success: false, message: "Unable to claim reward at this time." });
    }
    return res.json({ success: true, message: "Reward claimed.", reward });
  } catch (err) {
    next(err);
  }
};

// =====================
// GET /api/missions/history - Get user's mission reward history
// =====================
export const getMissionHistory = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const rewards = await ReaderReward.find({ user: req.user.id })
      .populate("mission", "activitiesCount completed rewardClaimed")
      .sort({ createdAt: -1 })
      .limit(limitNum)
      .skip(skip);

    const total = await ReaderReward.countDocuments({ user: req.user.id });

    return res.json({
      success: true,
      rewards: rewards.map((r) => ({
        id: r._id,
        amount: r.amount,
        status: r.status,
        createdAt: r.createdAt,
        mission: r.mission
          ? {
              activitiesCount: r.mission.activitiesCount,
              targetMin: r.mission.targetMin,
              completed: r.mission.completed,
              rewardClaimed: r.mission.rewardClaimed,
            }
          : null,
        metadata: r.metadata,
      })),
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// GET /api/missions/stats - Get aggregated mission stats
// =====================
export const getMissionStats = async (req, res, next) => {
  try {
    const userId = req.user.id;

    // Current period stats
    const { start, end } = getCurrentPeriod();
    const currentMission = await ReaderMission.findOne({
      user: userId,
      periodStart: start,
      periodEnd: end,
    });

    // Lifetime mission stats (aggregated from rewards)
    const lifetimeStats = await ReaderReward.aggregate([
      { $match: { user: userId } },
      {
        $group: {
          _id: null,
          totalRewards: { $sum: "$amount" },
          totalActivities: { $sum: 1 },
          completedMissions: {
            $sum: {
              $cond: [{ $eq: ["$mission", {}] }, 0, 1],
            },
          },
        },
      },
    ])[0];

    // Daily activity breakdown by type
    const activityBreakdown = await Promise.all([
      // Likes
      Like.countDocuments({
        user: userId,
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      }),
      // Comments
      Comment.countDocuments({
        user: userId,
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      }),
      // Reposts
      Repost.countDocuments({
        user: userId,
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      }),
    ]);

    return res.json({
      success: true,
      stats: {
        currentPeriod: {
          mission: currentMission
            ? {
                activitiesCount: currentMission.activitiesCount,
                targetMin: currentMission.targetMin,
                targetMax: currentMission.targetMax,
                completed: currentMission.completed,
                rewardClaimed: currentMission.rewardClaimed,
              }
            : { activitiesCount: 0, targetMin: MISSION_RULES.minActivities, targetMax: MISSION_RULES.maxActivities, completed: false },
        },
        lifetime: {
          totalRewards: lifetimeStats?.totalRewards || 0,
          totalActivities: lifetimeStats?.totalActivities || 0,
        },
        today: {
          activitiesCount: activityBreakdown[0] + activityBreakdown[1] + activityBreakdown[2],
          likes: activityBreakdown[0],
          comments: activityBreakdown[1],
          reposts: activityBreakdown[2],
        },
      },
    });
  } catch (err) {
    next(err);
  }
};