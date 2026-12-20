import Like from "../models/Like.js";
import Post from "../models/Post.js";
import Comment from "../models/Comment.js";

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
      await Post.findByIdAndUpdate(postId, { $inc: { likesCount: 1 } });
      return res.json({ success: true, liked: true, message: "Liked." });
    }

    if (commentId) {
      like = await Like.findOne({ user: userId, comment: commentId });
      if (like) {
        await like.deleteOne();
        await Comment.findByIdAndUpdate(commentId, { $inc: { likesCount: -1 } });
        return res.json({ success: true, liked: false, message: "Unliked." });
      }
      await Like.create({ user: userId, comment: commentId });
      await Comment.findByIdAndUpdate(commentId, { $inc: { likesCount: 1 } });
      return res.json({ success: true, liked: true, message: "Liked." });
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
