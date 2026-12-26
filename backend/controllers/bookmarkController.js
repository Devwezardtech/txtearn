import Bookmark from "../models/Bookmark.js";
import Post from "../models/Post.js";
import { notifyUser } from "../utils/notify.js";
import { incrementMissionActivity } from "./missionController.js";

// POST /api/bookmarks/:postId
export const toggleBookmark = async (req, res, next) => {
  try {
    const existing = await Bookmark.findOne({ user: req.user.id, post: req.params.postId });
    if (existing) {
      await existing.deleteOne();
      return res.json({ success: true, bookmarked: false, message: "Bookmark removed." });
    }

    const post = await Post.findById(req.params.postId);
    if (!post || post.isDeleted) {
      return res.status(404).json({ success: false, message: "Post not found." });
    }

    await Bookmark.create({ user: req.user.id, post: req.params.postId });

    await notifyUser({
      userId: post.user,
      actorId: req.user.id,
      type: "bookmark",
      title: "Post saved",
      data: { postId: post._id },
    });

    await incrementMissionActivity(req.user.id);

    return res.json({ success: true, bookmarked: true, message: "Bookmarked." });
  } catch (err) {
    next(err);
  }
};

// GET /api/bookmarks/me
export const getUserBookmarks = async (req, res, next) => {
  try {
    const bookmarks = await Bookmark.find({ user: req.user.id })
      .populate({
        path: "post",
        match: { isDeleted: false },
        populate: { path: "user", select: "username displayName avatar" },
      })
      .sort({ createdAt: -1 });
    const posts = bookmarks.map((b) => b.post).filter(Boolean);
    return res.json({ success: true, bookmarks: posts });
  } catch (err) {
    next(err);
  }
};
