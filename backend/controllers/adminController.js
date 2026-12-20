import User from "../models/User.js";

// GET /api/admin/stats
export const getAdminStats = async (req, res, next) => {
  try {
    const users = await User.countDocuments();
    const posts = await (await import("../models/Post.js")).default.countDocuments({ isDeleted: false });
    return res.json({ success: true, stats: { users, posts } });
  } catch (err) {
    next(err);
  }
};

// GET /api/admin/logs
export const getAdminLogs = async (req, res, next) => {
  try {
    const logs = await (await import("../models/AdminLog.js")).default.find()
      .populate("admin", "username")
      .sort({ createdAt: -1 })
      .limit(100);
    return res.json({ success: true, logs });
  } catch (err) {
    next(err);
  }
};
