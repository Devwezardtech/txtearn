import Comment from "../models/Comment.js";
import Post from "../models/Post.js";
import User from "../models/User.js";
import Like from "../models/Like.js";
import { getIO } from "../config/socket.js";
import { logger } from "../utils/logger.js";
import { notifyUser } from "../utils/notify.js";
import { incrementMissionActivity } from "./missionController.js";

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

    // Notify involved users (post owner, parent comment owner, other commenters) in realtime.
    const notified = new Set();
    const actorId = String(req.user.id);
    const actor = await User.findById(req.user.id).select("username displayName").lean();
    const actorName = actor?.displayName || actor?.username || "Someone";

    // Post owner
    if (post.user) {
      const ownerId = String(post.user);
      if (ownerId !== actorId) {
        await notifyUser({
          userId: post.user,
          actorId: req.user.id,
          type: "comment",
          title: parent ? "New reply on your post" : "New comment",
          message: parent ? `${actorName} replied on your post.` : `${actorName} commented on your post.`,
          data: { postId, commentId: comment._id, parentCommentId: parent || null, actorName },
        });
        notified.add(ownerId);
      } else {
        notified.add(ownerId);
      }
    }

    // Parent comment owner (reply target)
    if (parent) {
      const parentComment = await Comment.findById(parent).select("user").lean();
      const parentOwnerId = parentComment?.user ? String(parentComment.user) : null;
      if (parentOwnerId && parentOwnerId !== actorId && !notified.has(parentOwnerId)) {
        await notifyUser({
          userId: parentComment.user,
          actorId: req.user.id,
          type: "comment",
          title: "New reply",
          message: `${actorName} replied to your comment.`,
          data: { postId, commentId: comment._id, parentCommentId: parent, actorName },
        });
        notified.add(parentOwnerId);
      }
    }

    // Other users involved in this post's comments
    const involvedUserIds = await Comment.find({ post: postId, isDeleted: false }).distinct("user");
    for (const uid of involvedUserIds) {
      const key = String(uid);
      if (key === actorId || notified.has(key)) continue;
      await notifyUser({
        userId: uid,
        actorId: req.user.id,
        type: "comment",
        title: "New comment activity",
        message: `${actorName} also commented on a post you're in.`,
        data: { postId, commentId: comment._id, parentCommentId: parent || null, actorName },
      });
      notified.add(key);
    }

    await incrementMissionActivity(req.user.id);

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
      .populate("user", "username displayName avatar")
      .lean();

    const ids = comments.map((c) => c._id);
    const replies = ids.length
      ? await Comment.find({ post: postId, isDeleted: false, parent: { $in: ids } })
          .sort({ createdAt: 1 })
          .populate("user", "username displayName avatar")
          .lean()
      : [];

    const byParent = new Map();
    for (const r of replies) {
      const k = String(r.parent);
      if (!byParent.has(k)) byParent.set(k, []);
      byParent.get(k).push(r);
    }

    let likedSet = new Set();
    if (req.user?.id) {
      const allIds = [...ids, ...replies.map((r) => r._id)];
      if (allIds.length > 0) {
        const likes = await Like.find({ user: req.user.id, comment: { $in: allIds } }).select("comment").lean();
        likedSet = new Set(likes.map((l) => String(l.comment)));
      }
    }

    const withReplies = comments.map((c) => ({
      ...c,
      userLiked: likedSet.has(String(c._id)),
      replies: (byParent.get(String(c._id)) || []).map((r) => ({
        ...r,
        userLiked: likedSet.has(String(r._id)),
      })),
    }));
    return res.json({ success: true, comments: withReplies });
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
