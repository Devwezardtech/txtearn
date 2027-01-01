import User from "../models/User.js";
import Post from "../models/Post.js";
import Comment from "../models/Comment.js";
import Like from "../models/Like.js";
import Repost from "../models/Repost.js";
import Bookmark from "../models/Bookmark.js";
import Report from "../models/Report.js";
import CreatorEarning from "../models/CreatorEarning.js";
import ReaderMission from "../models/ReaderMission.js";
import ReaderReward from "../models/ReaderReward.js";
import BoostCampaign from "../models/BoostCampaign.js";
import Wallet from "../models/Wallet.js";
import Transaction from "../models/Transaction.js";
import AdImpression from "../models/AdImpression.js";
import PlatformConfig from "../models/PlatformConfig.js";
import PlatformAdView from "../models/PlatformAdView.js";
import { notifyUser } from "../utils/notify.js";
import { logger } from "../utils/logger.js";

// Configuration constants (editable by admins)
const ADMIN_CONFIG = {
  freePostsPerWindow: 5,
  postCharacterLimit: 50,
  creatorRevenuePercent: 60,
  platformRevenuePercent: 40,
  readerRewardPoolPercent: 10,
  minimumWithdrawalAmount: 0,
  usdToPhpRate: 56,
  maxBoostedPostsPerDay: 5,
  boostStartingDailyBudget: 0.29,
  missionTargetMin: 10,
  missionTargetMax: 100,
};

// =====================
// GET /api/admin/stats - Admin dashboard statistics
// =====================
export const getAdminStats = async (req, res, next) => {
  try {
    // Total registered users
    const totalUsers = await User.countDocuments();

    // Active users (isActive true)
    const activeUsers = await User.countDocuments({ isActive: true });

    // Total posts (not deleted)
    const totalPosts = await Post.countDocuments({ isDeleted: false });

    // Total views (PostView records)
    const totalViews = await (await import("../models/PostView.js")).default.countDocuments({});

    // Qualified views
    const qualifiedViews = await (await import("../models/PostView.js")).default.countDocuments({
      isQualified: true,
    });

    // Advertising revenue from valid impressions
    const adRevenueData = await AdImpression.aggregate([
      { $match: { providerStatus: "valid", currency: "USD" } },
      { $group: { _id: null, totalRevenue: { $sum: "$revenue" } } },
    ]);
    const totalAdRevenue = adRevenueData.length > 0 ? adRevenueData[0].totalRevenue : 0;

    // Creator liabilities (pending finalized earnings)
    const creatorLiabilities = await CreatorEarning.aggregate([
      { $match: { status: "pending" } },
      { $group: { _id: null, totalPending: { $sum: "$amount" } } },
    ]);
    const totalCreatorLiabilities = creatorLiabilities.length > 0 ? creatorLiabilities[0].totalPending : 0;

    // Boost revenue (paid boost campaign budgets; excludes pending_payment)
    const boostRevenueData = await BoostCampaign.aggregate([
      { $match: { status: { $in: ["active", "completed", "cancelled", "refunded"] } } },
      { $group: { _id: null, totalBudget: { $sum: "$budget" }, totalSpent: { $sum: "$spent" } } },
    ]);
    const totalBoostRevenue = boostRevenueData.length > 0 ? boostRevenueData[0].totalBudget : 0;
    const totalBoostSpent = boostRevenueData.length > 0 ? boostRevenueData[0].totalSpent : 0;

    // Reader reward pool funding (10% of finalized boost revenue)
    const totalReaderRewardPool = (totalBoostRevenue * ADMIN_CONFIG.readerRewardPoolPercent) / 100;

    // Platform revenue (ad platform share + boost platform share after reader pool)
    const platformRevenue = (totalAdRevenue * (ADMIN_CONFIG.platformRevenuePercent / 100))
      + (totalBoostRevenue * ((100 - ADMIN_CONFIG.readerRewardPoolPercent) / 100));

    // Pending withdrawals count and amount
    const pendingWithdrawals = await (await import("../models/WithdrawalRequest.js")).default.countDocuments({
      status: "pending",
    });
    const pendingWithdrawalAmountData = await (await import("../models/WithdrawalRequest.js")).default.aggregate([
      { $match: { status: "pending" } },
      { $group: { _id: null, totalAmount: { $sum: "$amount" } } },
    ]);
    const totalPendingWithdrawals = pendingWithdrawalAmountData.length > 0 ? pendingWithdrawalAmountData[0].totalAmount : 0;

    // Platform feed ads (after-5-posts cards) - views monitor (real data only)
    let platformCfg = await PlatformConfig.findOne({ key: "platform" });
    if (!platformCfg) platformCfg = await PlatformConfig.create({ key: "platform" });
    const platformAdsPreviewMode = !!platformCfg.adsPreviewEnabled;
    const viewFilter = { isPreview: platformAdsPreviewMode }; // ON => preview display views, OFF => real ad views

    const range = String(req.query.range || "7d");
    let platformAdViewsSeries = [];
    let since = new Date();
    let matchDate = {};
    if (range === "today") {
      since.setHours(0, 0, 0, 0);
      matchDate = { createdAt: { $gte: since } };
      const rows = await PlatformAdView.aggregate([
        { $match: { ...viewFilter, ...matchDate } },
        { $group: { _id: { $dateToString: { format: "%Y-%m-%d %H:00", date: "$createdAt" } }, views: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]);
      const map = new Map(rows.map((d) => [d._id, d.views]));
      for (let i = 23; i >= 0; i--) {
        const d = new Date();
        d.setMinutes(0, 0, 0);
        d.setHours(d.getHours() - i);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:00`;
        platformAdViewsSeries.push({ date: String(d.getHours()).padStart(2, "0") + ":00", views: map.get(key) || 0 });
      }
    } else if (range === "month") {
      since.setDate(since.getDate() - 29);
      since.setHours(0, 0, 0, 0);
      matchDate = { createdAt: { $gte: since } };
      const rows = await PlatformAdView.aggregate([
        { $match: { ...viewFilter, ...matchDate } },
        { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, views: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]);
      const map = new Map(rows.map((d) => [d._id, d.views]));
      for (let i = 29; i >= 0; i--) {
        const d = new Date(); d.setDate(d.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        platformAdViewsSeries.push({ date: key.slice(5), views: map.get(key) || 0 });
      }
    } else if (range === "year") {
      const start = new Date(new Date().getFullYear(), 0, 1);
      matchDate = { createdAt: { $gte: start } };
      const rows = await PlatformAdView.aggregate([
        { $match: { ...viewFilter, ...matchDate } },
        { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, views: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]);
      const map = new Map(rows.map((d) => [d._id, d.views]));
      const y = new Date().getFullYear();
      for (let m = 1; m <= 12; m++) {
        const key = `${y}-${String(m).padStart(2, "0")}`;
        platformAdViewsSeries.push({ date: key.slice(5), views: map.get(key) || 0 });
      }
    } else {
      // 7d default
      since.setDate(since.getDate() - 6);
      since.setHours(0, 0, 0, 0);
      matchDate = { createdAt: { $gte: since } };
      const rows = await PlatformAdView.aggregate([
        { $match: { ...viewFilter, ...matchDate } },
        { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, views: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]);
      const map = new Map(rows.map((d) => [d._id, d.views]));
      for (let i = 6; i >= 0; i--) {
        const d = new Date(); d.setDate(d.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        platformAdViewsSeries.push({ date: key.slice(5), views: map.get(key) || 0 });
      }
    }

    const platformAdViewsTotal = await PlatformAdView.countDocuments({ ...viewFilter, ...matchDate });

    return res.json({
      success: true,
      stats: {
        totalUsers,
        activeUsers,
        totalPosts,
        totalViews,
        qualifiedViews,
        totalAdRevenue: totalAdRevenue.toFixed(2),
        creatorLiabilities: totalCreatorLiabilities.toFixed(2),
        readerRewardPool: totalReaderRewardPool.toFixed(2),
        boostRevenue: totalBoostRevenue.toFixed(2),
        platformRevenue: platformRevenue.toFixed(2),
        pendingWithdrawals: pendingWithdrawals,
        pendingWithdrawalAmount: totalPendingWithdrawals.toFixed(2),
        platformAdViewsTotal,
        platformAdViewsSeries,
        platformAdsPreviewMode,
        platformAdsRange: range,
      },
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// GET /api/admin/logs - Admin activity logs
// =====================
export const getAdminLogs = async (req, res, next) => {
  try {
    const logs = await (await import("../models/AdminLog.js")).default.find()
      .populate("admin", "username")
      .sort({ createdAt: -1 })
      .limit(200);
    return res.json({ success: true, logs });
  } catch (err) {
    next(err);
  }
};

// =====================
// User Management

// GET /api/admin/users - View all users with pagination and search
// =====================
export const getAdminUsers = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search, status } = req.query;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const filter = {};
    if (search) {
      filter.$or = [
        { username: new RegExp(search, "i") },
        { displayName: new RegExp(search, "i") },
        { email: new RegExp(search, "i") },
      ];
    }
    if (status) {
      filter.isActive = status === "active";
    }

    const users = await User.find(filter)
      .select("-password")
      .sort({ lastLogin: -1, createdAt: -1 })
      .limit(limitNum)
      .skip(skip);

    const total = await User.countDocuments(filter);

    return res.json({
      success: true,
      users,
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/admin/users/:userId - View user details
export const getAdminUserDetails = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.userId).select("-password");
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    // Get user's stats
    const postsCount = await Post.countDocuments({ user: req.params.userId, isDeleted: false });
    const earnings = await (await import("../models/CreatorEarning.js")).default.findOne({
      user: req.params.userId,
    });
    const withdrawals = await (await import("../models/WithdrawalRequest.js")).default.find({
      user: req.params.userId,
    })
      .sort({ createdAt: -1 })
      .limit(5);

    return res.json({
      success: true,
      user,
      stats: {
        postsCount,
        earnings: earnings ? earnings.amount : 0,
        withdrawals,
      },
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/admin/users/:userId/suspend - Suspend user
export const suspendUser = async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.userId,
      { isActive: false, suspensionAppealStatus: "none", suspensionAppealMessage: "" },
      { new: true }
    );
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    await notifyUser({
      userId: user._id,
      actorId: req.user?.id,
      type: "system",
      title: "Account suspended",
      message: "Your account has been suspended by an admin. You can still access your account, but your posts are hidden from the feed. You may submit an appeal from your account.",
      data: { action: "suspended" },
    });

    return res.json({
      success: true,
      message: "User suspended.",
      user: { id: user._id, username: user.username, isActive: user.isActive, suspensionAppealStatus: user.suspensionAppealStatus },
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/admin/users/:userId/ban - Ban user (more severe than suspend)
export const banUser = async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(req.params.userId, { isActive: false, isDeactivated: true }, { new: true });
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    return res.json({
      success: true,
      message: "User banned.",
      user: { id: user._id, username: user.username, isActive: user.isActive, isDeactivated: user.isDeactivated },
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/admin/users/:userId/restore - Restore account
export const restoreUser = async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.userId,
      { isActive: true, isDeactivated: false, suspensionAppealStatus: "none", suspensionAppealMessage: "" },
      { new: true }
    );
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    await notifyUser({
      userId: user._id,
      actorId: req.user?.id,
      type: "system",
      title: "Account restored",
      message: "Your account has been restored. Your posts are visible on the feed again.",
      data: { action: "restored" },
    });

    return res.json({
      success: true,
      message: "Account restored.",
      user: { id: user._id, username: user.username, isActive: user.isActive, isDeactivated: user.isDeactivated, suspensionAppealStatus: user.suspensionAppealStatus },
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// Content Management

// GET /api/admin/posts - View all posts with pagination and search
// =====================
export const getAdminPosts = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search, status } = req.query;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const filter = { isDeleted: false };
    if (search) {
      filter.$or = [
        { content: new RegExp(search, "i") },
        { user: { $regex: search, $options: "i" } }, // won't work easily, skip
      ];
    }
    if (status === "deleted") {
      filter.isDeleted = true;
    } else if (status === "boosted") {
      filter.isBoosted = true;
    }

    const posts = await Post.find(filter)
      .populate("user", "username displayName")
      .sort({ createdAt: -1 })
      .limit(limitNum)
      .skip(skip);

    const total = await Post.countDocuments(filter);

    return res.json({
      success: true,
      posts,
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/admin/posts/:postId/delete - Delete post
export const deletePost = async (req, res, next) => {
  try {
    const post = await Post.findByIdAndUpdate(req.params.postId, { isDeleted: true }, { new: true });
    if (!post) {
      return res.status(404).json({ success: false, message: "Post not found." });
    }

    return res.json({ success: true, message: "Post deleted.", post });
  } catch (err) {
    next(err);
  }
};

// =====================
// Advertisement Management

// GET /api/admin/ads/config - Get ad configuration
// =====================
export const getAdConfig = async (req, res, next) => {
  try {
    return res.json({
      success: true,
      config: ADMIN_CONFIG,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/admin/ads/config - Update ad configuration
export const updateAdConfig = async (req, res, next) => {
  try {
    const { key, value } = req.body;
    if (ADMIN_CONFIG[key] !== undefined) {
      ADMIN_CONFIG[key] = value;
    }
    return res.json({ success: true, message: "Configuration updated.", config: ADMIN_CONFIG });
  } catch (err) {
    next(err);
  }
};

// =====================
// Creator Management

// GET /api/admin/creators/earnings - View creator earnings summary
// =====================
export const getCreatorsEarnings = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, sort = "totalEarned", order = "desc" } = req.query;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const sortOrder = order === "desc" ? -1 : 1;
    const sortField = (sort === "creatorEarnings" || sort === "totalEarned") ? "amount" : (sort || "createdAt");

    const earnings = await CreatorEarning.find()
      .populate("user", "username displayName")
      .populate("post", "content")
      .sort({ [sortField]: sortOrder })
      .limit(limitNum)
      .skip(skip);

    const total = await CreatorEarning.countDocuments();

    const totalFinalized = earnings
      .filter((e) => e.status === "finalized" || e.status === "paid")
      .reduce((sum, e) => sum + e.amount, 0);

    return res.json({
      success: true,
      earnings,
      summary: {
        totalFinalized: totalFinalized.toFixed(2),
        count: earnings.length,
        totalCount: total,
      },
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// Reader Rewards Management

// GET /api/admin/rewards/missions - View reader missions
// =====================
export const getReaderMissions = async (req, res, next) => {
  try {
    const missions = await ReaderMission.find()
      .sort({ periodStart: -1 });
    return res.json({ success: true, missions });
  } catch (err) {
    next(err);
  }
};

// =====================
// Boost Management

// GET /api/admin/boost/campaigns - View all boost campaigns
// =====================
export const getBoostCampaigns = async (req, res, next) => {
  try {
    const campaigns = await BoostCampaign.find()
      .populate("advertiser", "username displayName")
      .sort({ createdAt: -1 });
    return res.json({ success: true, campaigns });
  } catch (err) {
    next(err);
  }
};

// =====================
// Financial Administration

// GET /api/admin/transactions - View all transactions
// =====================
export const getAdminTransactions = async (req, res, next) => {
  try {
    const { page = 1, limit = 50, type, status } = req.query;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const filter = {};
    if (type) filter.type = type;
    if (status) filter.status = status;

    const transactions = await Transaction.find(filter)
      .populate("user", "username")
      .sort({ createdAt: -1 })
      .limit(limitNum)
      .skip(skip);

    const total = await Transaction.countDocuments(filter);

    return res.json({
      success: true,
      transactions,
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
// Platform Configuration

// GET /api/admin/config - Get all platform configuration
// =====================
const buildConfigResponse = (cfg) => ({
  ...ADMIN_CONFIG,
  minimumWithdrawalAmount: cfg.minimumWithdrawalAmount ?? ADMIN_CONFIG.minimumWithdrawalAmount,
    usdToPhpRate: cfg.usdToPhpRate ?? ADMIN_CONFIG.usdToPhpRate,
  payoutIntervalDays: cfg.payoutIntervalDays ?? 7,
  adPayPer100kViewsUsd: cfg.adPayPer100kViewsUsd,
  creatorSharePercent: cfg.creatorSharePercent,
  platformSharePercent: cfg.platformSharePercent,
  adsPreviewEnabled: !!cfg.adsPreviewEnabled,
  boostStartingDailyBudget: cfg.boostStartingDailyBudget ?? ADMIN_CONFIG.boostStartingDailyBudget,
  maxBoostedPostsPerDay: cfg.maxBoostedPostsPerDay ?? ADMIN_CONFIG.maxBoostedPostsPerDay,
  siteWebsite: cfg.siteWebsite || "https://txtearn.vercel.app",
  siteContactEmail: cfg.siteContactEmail || "support@txtearn.app",
  // DB-backed values (admin configurable, applied to all users)
  freePostsPerWindow: cfg.freePostsPerWindow ?? ADMIN_CONFIG.freePostsPerWindow,
  postCharacterLimit: cfg.postCharacterLimit ?? ADMIN_CONFIG.postCharacterLimit,
  creatorRevenuePercent: cfg.creatorRevenuePercent ?? ADMIN_CONFIG.creatorRevenuePercent,
  platformRevenuePercent: cfg.platformRevenuePercent ?? ADMIN_CONFIG.platformRevenuePercent,
  readerRewardPoolPercent: cfg.readerRewardPoolPercent ?? ADMIN_CONFIG.readerRewardPoolPercent,
});

export const getPlatformConfig = async (req, res, next) => {
  try {
    let cfg = await PlatformConfig.findOne({ key: 'platform' });
    if (!cfg) cfg = await PlatformConfig.create({ key: 'platform' });
    return res.json({ success: true, config: buildConfigResponse(cfg) });
  } catch (err) {
    next(err);
  }
};

// POST /api/admin/config - Update platform configuration
export const updatePlatformConfig = async (req, res, next) => {
  try {
    let cfg = await PlatformConfig.findOne({ key: 'platform' });
    if (!cfg) cfg = await PlatformConfig.create({ key: 'platform' });

    // Support bulk update (legacy/alternate form submits an object of values)
    if (!req.body?.key && req.body && typeof req.body === 'object') {
      const allowed = [
        'freePostsPerWindow','postCharacterLimit','creatorRevenuePercent','platformRevenuePercent',
        'readerRewardPoolPercent','minimumWithdrawalAmount','payoutIntervalDays','maxBoostedPostsPerDay','boostStartingDailyBudget'
      ];
      for (const k of allowed) {
        if (req.body[k] !== undefined) {
          const num = Number(req.body[k]);
          if (Number.isFinite(num)) {
            if (k === 'payoutIntervalDays' && ![7,15,30].includes(num)) continue;
            if (k === 'postCharacterLimit') cfg[k] = Math.max(10, Math.floor(num));
            else if (k === 'freePostsPerWindow') cfg[k] = Math.max(1, Math.floor(num));
            else if (k === 'maxBoostedPostsPerDay') cfg[k] = Math.max(1, Math.floor(num));
            else cfg[k] = num;
            if (ADMIN_CONFIG[k] !== undefined) ADMIN_CONFIG[k] = cfg[k];
          }
        }
      }
      await cfg.save();
      return res.json({ success: true, message: 'Configuration updated.', config: buildConfigResponse(cfg) });
    }

    const { key, value } = req.body;

    if (key === 'adsPreviewEnabled') {
      cfg.adsPreviewEnabled = !!value;
      await cfg.save();
      return res.json({ success: true, message: 'Configuration updated.', config: buildConfigResponse(cfg) });
    }

    if (key === 'minimumWithdrawalAmount' || key === 'payoutIntervalDays' || key === 'usdToPhpRate') {
      const num = Number(value);
      if (!Number.isFinite(num) || num < 0) return res.status(400).json({ success: false, message: 'Invalid numeric value.' });
      if (key === 'payoutIntervalDays' && ![7, 15, 30].includes(num)) {
        return res.status(400).json({ success: false, message: 'Payout interval must be 7, 15, or 30 days.' });
      }
      cfg[key] = num;
      if (ADMIN_CONFIG[key] !== undefined) ADMIN_CONFIG[key] = num;
      await cfg.save();
      return res.json({ success: true, message: 'Configuration updated.', config: buildConfigResponse(cfg) });
    }

    if (['adPayPer100kViewsUsd','creatorSharePercent','platformSharePercent'].includes(key)) {
      const num = Number(value);
      if (!Number.isFinite(num) || num < 0) return res.status(400).json({ success: false, message: 'Invalid numeric value.' });
      if ((key === 'creatorSharePercent' || key === 'platformSharePercent') && num > 100) {
        return res.status(400).json({ success: false, message: 'Percent must be 0-100.' });
      }
      cfg[key] = num;
      if (key === 'creatorSharePercent') cfg.platformSharePercent = Math.max(0, 100 - num);
      if (key === 'platformSharePercent') cfg.creatorSharePercent = Math.max(0, 100 - num);
      await cfg.save();
      return res.json({ success: true, message: 'Configuration updated.', config: buildConfigResponse(cfg) });
    }

    if (key === 'boostStartingDailyBudget') {
      const num = Number(value);
      if (!Number.isFinite(num) || num <= 0) return res.status(400).json({ success: false, message: 'Boost daily budget must be greater than 0.' });
      cfg.boostStartingDailyBudget = num;
      ADMIN_CONFIG.boostStartingDailyBudget = num;
      await cfg.save();
      return res.json({ success: true, message: 'Configuration updated.', config: buildConfigResponse(cfg) });
    }

    if (key === 'maxBoostedPostsPerDay') {
      const num = Number(value);
      if (!Number.isFinite(num) || num < 1) return res.status(400).json({ success: false, message: 'Max boosted posts per day must be at least 1.' });
      cfg.maxBoostedPostsPerDay = Math.floor(num);
      ADMIN_CONFIG.maxBoostedPostsPerDay = Math.floor(num);
      await cfg.save();
      return res.json({ success: true, message: 'Configuration updated.', config: buildConfigResponse(cfg) });
    }

    // DB-backed admin settings (applied globally to all users)
    if (['freePostsPerWindow','postCharacterLimit','creatorRevenuePercent','platformRevenuePercent','readerRewardPoolPercent'].includes(key)) {
      const num = Number(value);
      if (!Number.isFinite(num)) return res.status(400).json({ success: false, message: 'Invalid numeric value.' });
      if (key === 'freePostsPerWindow' && (num < 1 || num > 50)) return res.status(400).json({ success: false, message: 'Free posts per window must be between 1 and 50.' });
      if (key === 'postCharacterLimit' && (num < 10 || num > 5000)) return res.status(400).json({ success: false, message: 'Post character limit must be between 10 and 5000.' });
      if (key === 'creatorRevenuePercent' && (num < 10 || num > 90)) return res.status(400).json({ success: false, message: 'Creator revenue % must be between 10 and 90.' });
      if (key === 'platformRevenuePercent' && (num < 10 || num > 90)) return res.status(400).json({ success: false, message: 'Platform revenue % must be between 10 and 90.' });
      if (key === 'readerRewardPoolPercent' && (num < 1 || num > 30)) return res.status(400).json({ success: false, message: 'Reader reward pool % must be between 1 and 30.' });

      const normalized = (key === 'postCharacterLimit' || key === 'freePostsPerWindow') ? Math.floor(num) : num;
      cfg[key] = normalized;
      ADMIN_CONFIG[key] = normalized;

      // Keep related percentages consistent when one side is changed
      if (key === 'creatorRevenuePercent') cfg.platformRevenuePercent = Math.max(0, 100 - normalized);
      if (key === 'platformRevenuePercent') cfg.creatorRevenuePercent = Math.max(0, 100 - normalized);

      await cfg.save();
      return res.json({ success: true, message: 'Configuration updated.', config: buildConfigResponse(cfg) });
    }

    if (key === "siteWebsite" || key === "siteContactEmail") {
      const str = String(value ?? "").trim();
      if (key === "siteWebsite" && str && !/^https?:\/\//i.test(str)) {
        return res.status(400).json({ success: false, message: "Website must start with http:// or https://." });
      }
      if (key === "siteContactEmail" && str && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str)) {
        return res.status(400).json({ success: false, message: "Invalid contact email." });
      }
      cfg[key] = str;
      await cfg.save();
      return res.json({ success: true, message: "Configuration updated.", config: buildConfigResponse(cfg) });
    }

    if (ADMIN_CONFIG[key] !== undefined) {
      // Persist to DB so config survives restarts and applies globally.
      if (typeof ADMIN_CONFIG[key] === "number") {
        const num = Number(value);
        if (!Number.isFinite(num)) return res.status(400).json({ success: false, message: "Invalid numeric value." });
        cfg[key] = num;
        ADMIN_CONFIG[key] = num;
      } else {
        cfg[key] = value;
        ADMIN_CONFIG[key] = value;
      }
      await cfg.save();
      return res.json({ success: true, message: 'Configuration updated.', config: buildConfigResponse(cfg) });
    }
    return res.status(400).json({ success: false, message: 'Invalid configuration key.' });
  } catch (err) {
    next(err);
  }
};

// =====================
// GET /api/admin/withdrawals - List withdrawal requests for manual GCash payout
// =====================
export const getAdminWithdrawals = async (req, res, next) => {
  try {
    const WithdrawalRequest = (await import("../models/WithdrawalRequest.js")).default;
    const Wallet = (await import("../models/Wallet.js")).default;
    const User = (await import("../models/User.js")).default;

    const { status, page = 1, limit = 50 } = req.query;
    const pageNum = Math.max(parseInt(page) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit) || 50, 1), 200);
    const skip = (pageNum - 1) * limitNum;

    const filter = {};
    if (status) filter.status = status;

    const [items, total] = await Promise.all([
      WithdrawalRequest.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
      WithdrawalRequest.countDocuments(filter),
    ]);

    const userIds = [...new Set(items.map((w) => String(w.user)))];
    const [users, wallets] = await Promise.all([
      User.find({ _id: { $in: userIds } }).select("username displayName email payoutMethod").lean(),
      Wallet.find({ user: { $in: userIds } }).select("user creator.balance creator.pendingBalance reader.balance reader.pendingBalance").lean(),
    ]);

    const userMap = new Map(users.map((u) => [String(u._id), u]));
    const walletMap = new Map(wallets.map((w) => [String(w.user), w]));

    const withdrawals = items.map((w) => {
      const u = userMap.get(String(w.user));
      const wallet = walletMap.get(String(w.user));
      const readerBalance = Number(wallet?.reader?.balance || 0);
      const creatorBalance = Number(wallet?.creator?.balance || 0);
      const availableBalance = readerBalance + creatorBalance;
      const payout = u?.payoutMethod || {};
      const details = w.payoutDetails || {};
      return {
        ...w,
        userId: w.user,
        user: u ? { _id: u._id, username: u.username, displayName: u.displayName, email: u.email } : { _id: w.user },
        gcashName: details.accountName || payout.gcashName || "",
        gcashNumber: details.accountNumber || payout.gcashNumber || "",
        payoutProvider: details.provider || payout.provider || "",
        currentAvailableBalance: availableBalance,
      };
    });

    return res.json({
      success: true,
      withdrawals,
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
// POST /api/admin/withdrawals/:withdrawalId/confirm - Confirm manual GCash payment
// =====================
export const confirmAdminWithdrawal = async (req, res, next) => {
  try {
    const WithdrawalRequest = (await import("../models/WithdrawalRequest.js")).default;
    const { notifyUser } = await import("../utils/notify.js");

    const withdrawal = await WithdrawalRequest.findById(req.params.withdrawalId);
    if (!withdrawal) {
      return res.status(404).json({ success: false, message: "Withdrawal request not found." });
    }
    if (withdrawal.status === "completed") {
      return res.status(400).json({ success: false, message: "This withdrawal is already confirmed as successful." });
    }
    if (withdrawal.status !== "pending" && withdrawal.status !== "processing") {
      return res.status(400).json({ success: false, message: "Only pending withdrawal requests can be confirmed." });
    }

    withdrawal.status = "completed";
    withdrawal.processedAt = new Date();
    withdrawal.adminNotes = String(req.body?.adminNotes || withdrawal.adminNotes || "Confirmed manually after GCash transfer.").slice(0, 500);
    await withdrawal.save();

    try {
      const amountText = `$${Number(withdrawal.amount || 0).toFixed(2)}`;
      await notifyUser({
        userId: withdrawal.user,
        actorId: req.user?.id || null,
        type: "withdrawal",
        title: "Withdrawal successful",
        message: `Your withdrawal of ${amountText} was successfully sent to your GCash account.`,
        data: {
          withdrawalId: String(withdrawal._id),
          amount: withdrawal.amount,
          currency: withdrawal.currency || "USD",
          status: "completed",
          gcashNumber: withdrawal.payoutDetails?.accountNumber || "",
          gcashName: withdrawal.payoutDetails?.accountName || "",
        },
      });
    } catch (notifyErr) {
      console.error("Withdrawal confirm notification error:", notifyErr?.message || notifyErr);
    }

    try {
      const { getIO } = await import("../config/socket.js");
      const io = getIO();
      const payload = { userId: String(withdrawal.user), withdrawalId: String(withdrawal._id), status: "completed" };
      io.to(`user:${String(withdrawal.user)}`).emit("withdrawal:updated", payload);
      io.emit("admin:withdrawal:updated", payload);
    } catch {}

    return res.json({ success: true, message: "Withdrawal confirmed as successful.", withdrawal });
  } catch (err) {
    next(err);
  }
};

// =====================
// POST /api/admin/withdrawals/:withdrawalId/reject - Reject withdrawal request
// =====================
export const rejectAdminWithdrawal = async (req, res, next) => {
  try {
    const WithdrawalRequest = (await import("../models/WithdrawalRequest.js")).default;
    const { notifyUser } = await import("../utils/notify.js");

    const withdrawal = await WithdrawalRequest.findById(req.params.withdrawalId);
    if (!withdrawal) {
      return res.status(404).json({ success: false, message: "Withdrawal request not found." });
    }
    if (withdrawal.status === "completed") {
      return res.status(400).json({ success: false, message: "Completed withdrawals cannot be rejected." });
    }
    if (withdrawal.status === "failed" || withdrawal.status === "cancelled") {
      return res.status(400).json({ success: false, message: "This withdrawal is already rejected/cancelled." });
    }

    withdrawal.status = "failed";
    withdrawal.failureReason = String(req.body?.reason || "Rejected by admin.").slice(0, 500);
    withdrawal.adminNotes = String(req.body?.adminNotes || withdrawal.adminNotes || "").slice(0, 500);
    withdrawal.processedAt = new Date();
    await withdrawal.save();

    try {
      const amountText = `$${Number(withdrawal.amount || 0).toFixed(2)}`;
      const reason = withdrawal.failureReason ? ` ${withdrawal.failureReason}` : "";
      await notifyUser({
        userId: withdrawal.user,
        actorId: req.user?.id || null,
        type: "withdrawal",
        title: "Withdrawal rejected",
        message: `Your withdrawal request of ${amountText} was rejected.${reason}`,
        data: {
          withdrawalId: String(withdrawal._id),
          amount: withdrawal.amount,
          currency: withdrawal.currency || "USD",
          status: "failed",
          reason: withdrawal.failureReason,
        },
      });
    } catch (notifyErr) {
      console.error("Withdrawal reject notification error:", notifyErr?.message || notifyErr);
    }

    try {
      const { getIO } = await import("../config/socket.js");
      const io = getIO();
      const payload = { userId: String(withdrawal.user), withdrawalId: String(withdrawal._id), status: "failed" };
      io.to(`user:${String(withdrawal.user)}`).emit("withdrawal:updated", payload);
      io.emit("admin:withdrawal:updated", payload);
    } catch {}

    return res.json({ success: true, message: "Withdrawal rejected.", withdrawal });
  } catch (err) {
    next(err);
  }
};
