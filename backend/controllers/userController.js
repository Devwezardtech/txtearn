import User from "../models/User.js";
import Post from "../models/Post.js";
import { logger } from "../utils/logger.js";

// GET /api/users/me
export const getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    return res.json({ success: true, user: user.toPublicJSON() });
  } catch (err) {
    next(err);
  }
};

// PUT /api/users/me
export const updateProfile = async (req, res, next) => {
  try {
    const allowed = ["displayName", "bio", "avatar", "country"];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }

    const user = await User.findByIdAndUpdate(req.user.id, updates, {
      new: true,
      runValidators: true,
    }).select("-password");

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    return res.json({ success: true, message: "Profile updated.", user: user.toPublicJSON() });
  } catch (err) {
    next(err);
  }
};

// GET /api/users/:id
export const getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select("-password");
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    return res.json({ success: true, user: user.toPublicJSON() });
  } catch (err) {
    next(err);
  }
};

// GET /api/users/search
export const searchUsers = async (req, res, next) => {
  try {
    const { q } = req.query;
    const filter = { isActive: true };
    if (q) {
      filter.$or = [
        { username: new RegExp(q, "i") },
        { displayName: new RegExp(q, "i") },
      ];
    }
    const users = await User.find(filter).select("-password").limit(20).sort({ createdAt: -1 });
    return res.json({ success: true, users });
  } catch (err) {
    next(err);
  }
};

// GET /api/users/:id/posts
export const getUserPosts = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const posts = await Post.find({ user: req.params.id, isDeleted: false })
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));
    return res.json({ success: true, posts });
  } catch (err) {
    next(err);
  }
};

// GET /api/users/me/wallet
export const getUserWallets = async (req, res, next) => {
  try {
    res.json({ success: true, message: "Use /api/wallets/me for wallet details." });
  } catch (err) {
    next(err);
  }
};

export { logger };
