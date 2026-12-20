import Comment from "../models/Comment.js";
import Post from "../models/Post.js";
import { getIO } from "../config/socket.js";
import { logger } from "../utils/logger.js";

// POST /api/comments
export const createComment = async (req, res, next) => {
  try {
    const { postId, content, parent } = req.body;

    const post = await Post.findById(postId);
    if (!post || post.isDeleted) {
      return res.status(404).json({ success: false, message: "Post not found." });
    }

    const comment = await Comment.create({
      post: postId,
      user: req.user.id,
      parent: parent || null,
      content: content.trim(),
    });

    await Post.findByIdAndUpdate(postId, { $inc: { commentsCount: 1 } });

    const populated = await Comment.findById(comment._id)
      .populate("user", "username displayName avatar")
      .lean();

    try {
      const io = getIO();
      io.to(`post:${postId}`).emit("newComment", populated);
    } catch (e) {}

    logger.info(`Comment created: ${comment._id}`);

    return res.status(201).json({ success: true, message: "Comment added.", comment: populated });
  } catch (err) {
    next(err);
  }
};

// GET /api/comments/post/:postId
export const getComments = async (req, res, next) => {
  try {
    const { postId } = req.params;
    const { page = 1, limit = 50 } = req.query;
    const comments = await Comment.find({
      post: postId,
      isDeleted: false,
      parent: null,
    })
      .sort({ createdAt: 1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit))
      .populate("user", "username displayName avatar");
    return res.json({ success: true, comments });
  } catch (err) {
    next(err);
  }
};

// PUT /api/comments/:commentId
export const updateComment = async (req, res, next) => {
  try {
    const { content } = req.body;
    const comment = await Comment.findById(req.params.commentId);
    if (!comment || comment.isDeleted) {
      return res.status(404).json({ success: false, message: "Comment not found." });
    }
    if (comment.user.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: "Not authorized." });
    }
    comment.content = content.trim();
    await comment.save();
    return res.json({ success: true, message: "Comment updated.", comment });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/comments/:commentId
export const deleteComment = async (req, res, next) => {
  try {
    const comment = await Comment.findById(req.params.commentId);
    if (!comment) {
      return res.status(404).json({ success: false, message: "Comment not found." });
    }
    if (comment.user.toString() !== req.user.id && req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Not authorized." });
    }
    comment.isDeleted = true;
    await comment.save();
    return res.json({ success: true, message: "Comment deleted." });
  } catch (err) {
    next(err);
  }
};
