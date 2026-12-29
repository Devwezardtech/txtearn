import User from "../models/User.js";
import Post from "../models/Post.js";
import Follow from "../models/Follow.js";
import { logger } from "../utils/logger.js";
import { cloudinary, cloudinaryConfigured } from "../config/cloudinary.js";

const buildUserProfile = async (user) => {
  const [postsCount, followersCount, followingCount] = await Promise.all([
    Post.countDocuments({ user: user._id, isDeleted: false }),
    Follow.countDocuments({ following: user._id }),
    Follow.countDocuments({ follower: user._id }),
  ]);
  return {
    ...user.toPublicJSON(),
    postsCount,
    followersCount,
    followingCount,
  };
};

// GET /api/users/me
export const getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    return res.json({ success: true, user: await buildUserProfile(user) });
  } catch (err) {
    next(err);
  }
};

// PUT /api/users/me
export const updateProfile = async (req, res, next) => {
  try {
    const allowed = ["displayName", "username", "bio", "avatar", "country"];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }

    if (updates.displayName !== undefined) {
      const v = String(updates.displayName).trim();
      if (!v) return res.status(400).json({ success: false, message: "Display name cannot be empty." });
      if (!/^[A-Za-z\s]+$/.test(v)) return res.status(400).json({ success: false, message: "Display name must contain letters only." });
      updates.displayName = v;
    }

    if (updates.username !== undefined) {
      const v = String(updates.username).trim().toLowerCase();
      if (!/^[a-z0-9_]{3,20}$/.test(v)) {
        return res.status(400).json({ success: false, message: "Username must be 3-20 characters and contain only lowercase letters, numbers, or underscores." });
      }
      const existing = await User.findOne({ username: v, _id: { $ne: req.user.id } }).select("_id");
      if (existing) {
        return res.status(409).json({ success: false, message: "Username is already taken." });
      }
      updates.username = v;
    }

    const user = await User.findByIdAndUpdate(req.user.id, updates, {
      new: true,
      runValidators: true,
    }).select("-password");

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    return res.json({ success: true, message: "Profile updated.", user: await buildUserProfile(user) });
  } catch (err) {
    if (err?.code === 11000 && err?.keyPattern?.username) {
      return res.status(409).json({ success: false, message: "Username is already taken." });
    }
    next(err);
  }
};

// POST /api/users/me/avatar
export const uploadMyAvatar = async (req, res, next) => {
  try {
    if (!cloudinaryConfigured) {
      return res.status(500).json({ success: false, message: "Image upload is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET." });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: "No image file uploaded." });
    }
    if (!req.file.mimetype?.startsWith("image/")) {
      return res.status(400).json({ success: false, message: "Only image files are allowed." });
    }

    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: "txtearn/avatars",
          resource_type: "image",
          transformation: [{ width: 400, height: 400, crop: "fill", gravity: "face" }],
        },
        (error, uploaded) => (error ? reject(error) : resolve(uploaded))
      );
      stream.end(req.file.buffer);
    });

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { avatar: result.secure_url },
      { new: true, runValidators: true }
    ).select("-password");

    if (!user) return res.status(404).json({ success: false, message: "User not found." });

    return res.json({
      success: true,
      message: "Avatar uploaded.",
      avatar: result.secure_url,
      user: user.toPublicJSON(),
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/users/:id
export const getUserById = async (req, res, next) => {
  try {
    const targetId = req.params.id === "me" ? req.user?.id : req.params.id;
    if (!targetId) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }
    const user = await User.findById(targetId).select("-password");
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    return res.json({ success: true, user: await buildUserProfile(user) });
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
    const userId = req.params.id === "me" ? req.user?.id : req.params.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }
    const posts = await Post.find({ user: userId, isDeleted: false })
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit))
      .populate("user", "username displayName avatar");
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

// POST /api/users/me/appeal
export const submitSuspensionAppeal = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ success: false, message: "User not found." });
    if (user.isDeactivated) return res.status(403).json({ success: false, message: "Account is deactivated." });
    if (user.isActive) return res.status(400).json({ success: false, message: "Account is not suspended." });
    if (user.suspensionAppealStatus === "pending") {
      return res.json({ success: true, message: "Appeal already submitted. Waiting for review.", appealStatus: user.suspensionAppealStatus });
    }
    user.suspensionAppealStatus = "pending";
    user.suspensionAppealMessage = String(req.body?.message || "").slice(0, 300);
    await user.save();
    return res.json({ success: true, message: "Appeal submitted. Waiting for admin review.", appealStatus: user.suspensionAppealStatus, suspensionAppealMessage: user.suspensionAppealMessage });
  } catch (err) {
    next(err);
  }
};

// GET /api/users/me/payout-method
export const getMyPayoutMethod = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select("payoutMethod");
    if (!user) return res.status(404).json({ success: false, message: "User not found." });
    return res.json({
      success: true,
      payoutMethod: user.payoutMethod || { provider: "", gcashNumber: "", gcashName: "" },
    });
  } catch (err) {
    next(err);
  }
};

// PUT /api/users/me/payout-method
export const saveMyPayoutMethod = async (req, res, next) => {
  try {
    const provider = String(req.body?.provider || "").trim().toLowerCase();
    if (provider !== "gcash") {
      return res.status(400).json({ success: false, message: "Only GCash is supported for now." });
    }
    const gcashNumber = String(req.body?.gcashNumber || "").trim();
    const gcashName = String(req.body?.gcashName || "").trim();

    if (!/^09\d{9}$/.test(gcashNumber)) {
      return res.status(400).json({ success: false, message: "GCash number must be 11 digits and start with 09." });
    }
    if (!gcashName || gcashName.length < 2) {
      return res.status(400).json({ success: false, message: "GCash account name is required." });
    }
    if (gcashName.length > 80) {
      return res.status(400).json({ success: false, message: "GCash account name is too long." });
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { payoutMethod: { provider: "gcash", gcashNumber, gcashName } },
      { new: true, runValidators: true }
    ).select("payoutMethod");

    if (!user) return res.status(404).json({ success: false, message: "User not found." });

    return res.json({
      success: true,
      message: "GCash details saved. Please make sure the number and name are correct. Your earnings will be sent to this GCash account.",
      payoutMethod: user.payoutMethod,
    });
  } catch (err) {
    next(err);
  }
};

export { logger };
