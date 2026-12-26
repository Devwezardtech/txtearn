import PostView from "../models/PostView.js";
import Post from "../models/Post.js";
import { getIO } from "../config/socket.js";

// POST /api/views - Record a post view (unique per user per post)
export const recordPostView = async (req, res, next) => {
  try {
    const { postId } = req.body;
    const userId = req.user?.id || null;
    if (!postId) {
      return res.status(400).json({ success: false, message: "postId is required." });
    }

    const post = await Post.findById(postId).select("_id viewsCount isDeleted");
    if (!post || post.isDeleted) {
      return res.status(404).json({ success: false, message: "Post not found." });
    }

    // Only count logged-in user views (unique by userId)
    if (!userId) {
      return res.json({ success: true, counted: false, viewsCount: post.viewsCount || 0 });
    }

    let counted = false;
    try {
      await PostView.create({ post: postId, user: userId });
      const updated = await Post.findByIdAndUpdate(
        postId,
        { $inc: { viewsCount: 1 } },
        { new: true }
      ).select("viewsCount");
      post.viewsCount = updated?.viewsCount ?? (post.viewsCount || 0) + 1;
      counted = true;
    } catch (err) {
      // Duplicate view (same user already viewed this post) - do not increment
      if (err?.code !== 11000) throw err;
      const fresh = await Post.findById(postId).select("viewsCount");
      post.viewsCount = fresh?.viewsCount ?? post.viewsCount ?? 0;
    }

    try {
      const io = getIO();
      io.emit("post:viewed", { postId: String(postId), viewsCount: post.viewsCount || 0 });
    } catch {
      // socket not critical
    }

    return res.json({
      success: true,
      counted,
      viewsCount: post.viewsCount || 0,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/views/post/:postId - Get view stats for a post
export const getPostViews = async (req, res, next) => {
  try {
    const post = await Post.findById(req.params.postId).select("viewsCount");
    if (!post) {
      return res.status(404).json({ success: false, message: "Post not found." });
    }
    const totalViews = await PostView.countDocuments({ post: req.params.postId });
    return res.json({
      success: true,
      postId: req.params.postId,
      viewsCount: post.viewsCount || 0,
      totalViews,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/views/user/me - Get current user's view history
export const getUserViewHistory = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const views = await PostView.find({ user: req.user.id })
      .populate({ path: "post", select: "content user", populate: { path: "user", select: "username displayName" } })
      .sort({ createdAt: -1 })
      .limit(limitNum)
      .skip(skip);

    const total = await PostView.countDocuments({ user: req.user.id });

    return res.json({
      success: true,
      views,
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    });
  } catch (err) {
    next(err);
  }
};
