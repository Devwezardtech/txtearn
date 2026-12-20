import Follow from "../models/Follow.js";
import User from "../models/User.js";
import Notification from "../models/Notification.js";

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

    await Notification.create({
      user: targetId,
      type: "follow",
      title: "New follower",
      message: "Someone started following you.",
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
    const existing = await Follow.findOne({ follower: req.user.id, following: req.params.userId });
    return res.json({ success: true, following: !!existing });
  } catch (err) {
    next(err);
  }
};
