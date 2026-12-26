import Like from "../models/Like.js";
import Post from "../models/Post.js";
import Comment from "../models/Comment.js";
import { notifyUser } from "../utils/notify.js";
import { incrementMissionActivity } from "./missionController.js";
import { getIO } from "../config/socket.js";

// POST /api/likes
export const toggleLike = async (req, res, next) => {
  try {
    const { postId, commentId } = req.body;
    const userId = req.user.id;

    let like = null;
    if (postId) {
      like = await Like.findOne({ user: userId, post: postId });
      if (like) {
        await like.deleteOne();
        await Post.findByIdAndUpdate(postId, { $inc: { likesCount: -1 } });
        return res.json({ success: true, liked: false, message: "Unliked." });
      }
      await Like.create({ user: userId, post: postId });
      const post = await Post.findByIdAndUpdate(postId, { $inc: { likesCount: 1 } }, { new: false });
      if (post) {
        await notifyUser({
          userId: post.user,
          actorId: userId,
          type: "like",
          title: "New like",
          data: { postId },
        });
      }
      await incrementMissionActivity(userId);
      return res.json({ success: true, liked: true, message: "Liked." });
    }

    if (commentId) {
      const comment = await Comment.findById(commentId).select("user post likesCount");
      if (!comment) {
        return res.status(404).json({ success: false, message: "Comment not found." });
      }

      like = await Like.findOne({ user: userId, comment: commentId });
      if (like) {
        await like.deleteOne();
        const updated = await Comment.findByIdAndUpdate(commentId, { $inc: { likesCount: -1 } }, { new: true }).select("likesCount");
        const likesCount = Math.max(0, updated?.likesCount ?? ((comment.likesCount || 1) - 1));
        try {
          const io = getIO();
          io.to(`post:${String(comment.post)}`).emit("commentLiked", {
            commentId,
            postId: String(comment.post),
            likesCount,
            userId,
            liked: false,
          });
        } catch (e) {}
        return res.json({ success: true, liked: false, likesCount, message: "Unliked." });
      }

      await Like.create({ user: userId, comment: commentId });
      const updated = await Comment.findByIdAndUpdate(commentId, { $inc: { likesCount: 1 } }, { new: true }).select("likesCount");
      const likesCount = updated?.likesCount ?? ((comment.likesCount || 0) + 1);

      await notifyUser({
        userId: comment.user,
        actorId: userId,
        type: "like",
        title: "Comment like",
        message: undefined,
        data: { postId: String(comment.post), commentId },
      });

      try {
        const io = getIO();
        io.to(`post:${String(comment.post)}`).emit("commentLiked", {
          commentId,
          postId: String(comment.post),
          likesCount,
          userId,
          liked: true,
        });
      } catch (e) {}

      await incrementMissionActivity(userId);
      return res.json({ success: true, liked: true, likesCount, message: "Liked." });
    }

    return res.status(400).json({ success: false, message: "postId or commentId is required." });
  } catch (err) {
    next(err);
  }
};

// GET /api/likes/post/:postId
export const getPostLikes = async (req, res, next) => {
  try {
    const likes = await Like.find({ post: req.params.postId }).populate("user", "username displayName avatar");
    return res.json({ success: true, likes, count: likes.length });
  } catch (err) {
    next(err);
  }
};

// GET /api/likes/comment/:commentId
export const getCommentLikes = async (req, res, next) => {
  try {
    const likes = await Like.find({ comment: req.params.commentId }).populate("user", "username displayName avatar");
    return res.json({ success: true, likes, count: likes.length });
  } catch (err) {
    next(err);
  }
};
