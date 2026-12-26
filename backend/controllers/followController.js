import Follow from "../models/Follow.js";
import User from "../models/User.js";
import Notification from "../models/Notification.js";
import { notifyUser } from "../utils/notify.js";

// POST /api/follows/:userId/follow
export const followUser = async (req, res, next) => {
  try {
    const targetId = req.params.userId;
    if (targetId === req.user.id) {
      return res.status(400).json({ success: false, message: "You cannot follow yourself." });
    }

    const target = await User.findById(targetId);
    if (!target || !target.isActive) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    const existing = await Follow.findOne({ follower: req.user.id, following: targetId });
    if (existing) {
      return res.status(400).json({ success: false, message: "Already following this user." });
    }

    await Follow.create({ follower: req.user.id, following: targetId });

    await notifyUser({
      userId: targetId,
      actorId: req.user.id,
      type: "follow",
      title: "New follower",
      data: { followerId: req.user.id },
    });

    return res.json({ success: true, message: "Following now." });
  } catch (err) {
    next(err);
  }
};

// POST /api/follows/:userId/unfollow
export const unfollowUser = async (req, res, next) => {
  try {
    await Follow.findOneAndDelete({ follower: req.user.id, following: req.params.userId });
    return res.json({ success: true, message: "Unfollowed." });
  } catch (err) {
    next(err);
  }
};

// GET /api/follows/:userId/followers
export const getFollowers = async (req, res, next) => {
  try {
    const follows = await Follow.find({ following: req.params.userId })
      .populate("follower", "username displayName avatar")
      .sort({ createdAt: -1 });
    return res.json({ success: true, followers: follows.map((f) => f.follower) });
  } catch (err) {
    next(err);
  }
};

// GET /api/follows/:userId/following
export const getFollowing = async (req, res, next) => {
  try {
    const follows = await Follow.find({ follower: req.params.userId })
      .populate("following", "username displayName avatar")
      .sort({ createdAt: -1 });
    return res.json({ success: true, following: follows.map((f) => f.following) });
  } catch (err) {
    next(err);
  }
};

// GET /api/follows/:userId/status
export const checkFollowStatus = async (req, res, next) => {
  try {
    if (!req.user?.id) {
      return res.json({ success: true, following: false });
    }
    const existing = await Follow.findOne({ follower: req.user.id, following: req.params.userId });
    return res.json({ success: true, following: !!existing });
  } catch (err) {
    next(err);
  }
};

// POST /api/follows/:userId/block
export const blockUser = async (req, res, next) => {
  try {
    const targetId = req.params.userId;
    if (targetId === req.user.id) {
      return res.status(400).json({ success: false, message: "You cannot block yourself." });
    }

    const target = await User.findById(targetId);
    if (!target || !target.isActive) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    // Add to current user's blocked list
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $addToSet: { blocked: targetId } },
      { new: true }
    );

    // Also add to target user's blocked list (optional - mutual blocking)
    await User.findByIdAndUpdate(targetId, { $addToSet: { blocked: req.user.id } }, { new: true });

    return res.json({ success: true, message: "User blocked.", blocked: user.blocked });
  } catch (err) {
    next(err);
  }
};

// POST /api/follows/:userId/unblock
export const unblockUser = async (req, res, next) => {
  try {
    const targetId = req.params.userId;
    
    // Remove from current user's blocked list
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $pull: { blocked: targetId } },
      { new: true }
    );

    // Also remove from target user's blocked list (optional)
    await User.findByIdAndUpdate(targetId, { $pull: { blocked: req.user.id } }, { new: true });

    return res.json({ success: true, message: "User unblocked.", blocked: user.blocked });
  } catch (err) {
    next(err);
  }
};

// GET /api/follows/:userId/blocked
export const getBlockedUsers = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.userId).select("blocked");
    const blockedIds = user.blocked;
    
    const blockedUsers = await User.find({ _id: { $in: blockedIds } })
      .select("username displayName avatar isActive")
      .sort({ createdAt: -1 });
    
    return res.json({ success: true, blocked: blockedUsers });
  } catch (err) {
    next(err);
  }
};
