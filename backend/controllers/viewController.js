import PostView from "../models/PostView.js";
import Post from "../models/Post.js";

// POST /api/views
export const recordPostView = async (req, res, next) => {
  try {
    const { postId } = req.body;
    const userId = req.user ? req.user.id : null;
    const ip = req.ip || "";
    const userAgent = req.get("User-Agent") || "";

    const post = await Post.findById(postId);
    if (!post || post.isDeleted) {
      return res.status(404).json({ success: false, message: "Post not found." });
    }

    const viewData = { post: postId, ip, userAgent };
    if (userId) viewData.user = userId;

    // Record view (unique per user per post; anonymous tracked by ip)
    const query = userId ? { post: postId, user: userId } : { post: postId, ip };
    const existing = await PostView.findOne(query);
    if (!existing) {
      await PostView.create(viewData);
      await Post.findByIdAndUpdate(postId, { $inc: { viewsCount: 1 } });
    }

    return res.json({ success: true, message: "View recorded." });
  } catch (err) {
    next(err);
  }
};

// GET /api/views/post/:postId
export const getPostViews = async (req, res, next) => {
  try {
    const post = await Post.findById(req.params.postId);
    if (!post) {
      return res.status(404).json({ success: false, message: "Post not found." });
    }
    const count = await PostView.countDocuments({ post: req.params.postId });
    return res.json({ success: true, postId: req.params.postId, viewsCount: post.viewsCount, uniqueViews: count });
  } catch (err) {
    next(err);
  }
};
