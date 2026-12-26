import Repost from "../models/Repost.js";
import Post from "../models/Post.js";
import { notifyUser } from "../utils/notify.js";
import { incrementMissionActivity } from "./missionController.js";

// POST /api/reposts
export const createRepost = async (req, res, next) => {
  try {
    const { postId } = req.body;

    const post = await Post.findById(postId);
    if (!post || post.isDeleted) {
      return res.status(404).json({ success: false, message: "Post not found." });
    }

    const existing = await Repost.findOne({ user: req.user.id, post: postId });
    if (existing) {
      return res.status(400).json({ success: false, message: "Already reposted." });
    }

    await Repost.create({ user: req.user.id, post: postId });
    await Post.findByIdAndUpdate(postId, { $inc: { repostsCount: 1 } });

    await notifyUser({
      userId: post.user,
      actorId: req.user.id,
      type: "repost",
      title: "New repost",
      data: { postId },
    });

    await incrementMissionActivity(req.user.id);

    return res.status(201).json({ success: true, message: "Reposted." });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/reposts/:repostId
export const deleteRepost = async (req, res, next) => {
  try {
    const repost = await Repost.findById(req.params.repostId);
    if (!repost) {
      return res.status(404).json({ success: false, message: "Repost not found." });
    }
    if (repost.user.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: "Not authorized." });
    }
    await Post.findByIdAndUpdate(repost.post, { $inc: { repostsCount: -1 } });
    await repost.deleteOne();
    return res.json({ success: true, message: "Repost removed." });
  } catch (err) {
    next(err);
  }
};

// GET /api/reposts/post/:postId
export const getPostReposts = async (req, res, next) => {
  try {
    const reposts = await Repost.find({ post: req.params.postId })
      .populate("user", "username displayName avatar")
      .sort({ createdAt: -1 });
    return res.json({ success: true, reposts, count: reposts.length });
  } catch (err) {
    next(err);
  }
};

export const getUserReposts = async (req, res, next) => {
  try {
    const reposts = await Repost.find({ user: req.params.userId })
      .populate({ path: "post", populate: { path: "user", select: "username displayName avatar" } })
      .sort({ createdAt: -1 })
      .limit(50);
    const items = reposts
      .filter((r) => r.post && !r.post.isDeleted)
      .map((r) => ({
        ...r.post.toObject(),
        repostedAt: r.createdAt,
        repostId: r._id,
      }));
    return res.json({ success: true, reposts: items });
  } catch (err) {
    next(err);
  }
};
