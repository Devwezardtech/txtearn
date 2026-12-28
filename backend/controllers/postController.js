import Post from "../models/Post.js";
import User from "../models/User.js";
import Wallet from "../models/Wallet.js";
import Transaction from "../models/Transaction.js";
import Follow from "../models/Follow.js";
import PlatformConfig from "../models/PlatformConfig.js";
import { getIO } from "../config/socket.js";
import { logger } from "../utils/logger.js";
import { notifyUser } from "../utils/notify.js";

const DEFAULT_FREE_POSTS_PER_WINDOW = 5;
const DEFAULT_POST_CHARACTER_LIMIT = 50;
const PAID_POST_COST = 10; // ₱10
const CURRENCY = "PHP";

const getPostSettings = async () => {
  try {
    const cfg = await PlatformConfig.findOne({ key: "platform" }).lean();
    const freePostsPerWindow = Number.isFinite(Number(cfg?.freePostsPerWindow))
      ? Math.max(1, Math.floor(Number(cfg.freePostsPerWindow)))
      : DEFAULT_FREE_POSTS_PER_WINDOW;
    const postCharacterLimit = Number.isFinite(Number(cfg?.postCharacterLimit))
      ? Math.max(10, Math.floor(Number(cfg.postCharacterLimit)))
      : DEFAULT_POST_CHARACTER_LIMIT;
    return { freePostsPerWindow, postCharacterLimit };
  } catch {
    return { freePostsPerWindow: DEFAULT_FREE_POSTS_PER_WINDOW, postCharacterLimit: DEFAULT_POST_CHARACTER_LIMIT };
  }
};

const getWindowStart = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), 0, 0, 0);
};

// Helper: count posts in rolling 24-hour window
const countRecentPosts = async (userId) => {
  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return Post.countDocuments({ user: userId, createdAt: { $gte: twentyFourHoursAgo }, isDeleted: false });
};

// POST /api/posts
export const createPost = async (req, res, next) => {
  try {
    const { content, mediaUrls = [] } = req.body;
    const userId = req.user.id;
    const { freePostsPerWindow, postCharacterLimit } = await getPostSettings();

    if (!content || content.trim().length === 0) {
      return res.status(400).json({ success: false, message: "Content is required." });
    }
    if (content.length > postCharacterLimit) {
      return res.status(400).json({ success: false, message: `Content cannot exceed ${postCharacterLimit} characters.` });
    }

    const recentCount = await countRecentPosts(userId);
    let isPaid = false;

    if (recentCount >= freePostsPerWindow) {
      // Paid post: require wallet balance
      const wallet = await Wallet.findOne({ user: userId });
      if (!wallet || wallet.balance < PAID_POST_COST) {
        return res.status(402).json({
          success: false,
          message: `This post costs ₱${PAID_POST_COST}. Your wallet balance is insufficient.`,
          code: "INSUFFICIENT_BALANCE",
          required: PAID_POST_COST,
          currency: CURRENCY,
        });
      }

      // Debit wallet
      wallet.balance -= PAID_POST_COST;
      await wallet.save();

      await Transaction.create({
        user: userId,
        wallet: wallet._id,
        type: "boost_spend",
        amount: PAID_POST_COST,
        currency: CURRENCY,
        status: "completed",
        description: "Paid post beyond free daily limit",
        metadata: { postCost: true },
      });

      isPaid = true;
    }

    const post = await Post.create({
      user: userId,
      content: content.trim(),
      mediaUrls: Array.isArray(mediaUrls) ? mediaUrls.slice(0, 4) : [],
      isPaid,
    });

    const populated = await Post.findById(post._id)
      .populate("user", "username displayName avatar")
      .lean();

    // Emit socket event to followers
    try {
      const io = getIO();
      io.emit("newPost", populated);
    } catch (e) {
      // Socket not critical
    }

    // Notify followers about new post
    try {
      const followers = await Follow.find({ following: userId }).select("follower").lean();
      const actorName = populated?.user?.displayName || populated?.user?.username || "Someone";
      await Promise.all(
        followers.map((f) =>
          notifyUser({
            userId: f.follower,
            actorId: userId,
            type: "post",
            title: "New post",
            data: { postId: post._id, actorName },
          })
        )
      );
    } catch (e) {
      // notification failure should not block post creation
    }

    logger.info(`Post created: ${post._id} (paid=${isPaid})`);

    return res.status(201).json({
      success: true,
      message: "Post created.",
      post: populated,
      isPaid,
      cost: isPaid ? PAID_POST_COST : 0,
      currency: isPaid ? CURRENCY : null,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/posts
export const getPosts = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, following } = req.query;
    const filter = { isDeleted: false };

    let posts = Post.find(filter)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit))
      .populate("user", "username displayName avatar");

    const total = await Post.countDocuments(filter);
    const data = await posts;

    return res.json({ success: true, posts: data, page: parseInt(page), total, totalPages: Math.ceil(total / parseInt(limit)) });
  } catch (err) {
    next(err);
  }
};

// GET /api/posts/:id
export const getPostById = async (req, res, next) => {
  try {
    const post = await Post.findById(req.params.id)
      .populate("user", "username displayName avatar")
      .lean();
    if (!post || post.isDeleted) {
      return res.status(404).json({ success: false, message: "Post not found." });
    }
    return res.json({ success: true, post });
  } catch (err) {
    next(err);
  }
};

// PUT /api/posts/:id
export const updatePost = async (req, res, next) => {
  try {
    const { content } = req.body;
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: "Post not found." });
    }
    if (post.user.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: "Not authorized to edit this post." });
    }
    if (content) {
      const { postCharacterLimit } = await getPostSettings();
      if (content.length > postCharacterLimit) {
        return res.status(400).json({ success: false, message: `Content cannot exceed ${postCharacterLimit} characters.` });
      }
      post.content = content.trim();
    }
    await post.save();
    return res.json({ success: true, message: "Post updated.", post });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/posts/:id
export const deletePost = async (req, res, next) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: "Post not found." });
    }
    if (post.user.toString() !== req.user.id && req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Not authorized to delete this post." });
    }
    post.isDeleted = true;
    await post.save();
    return res.json({ success: true, message: "Post deleted." });
  } catch (err) {
    next(err);
  }
};

// GET /api/posts/cost-info
export const getPostCostInfo = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { freePostsPerWindow, postCharacterLimit } = await getPostSettings();
    const recentCount = await countRecentPosts(userId);
    const freeRemaining = Math.max(0, freePostsPerWindow - recentCount);
    const isPaid = recentCount >= freePostsPerWindow;

    return res.json({
      success: true,
      freePostsPerWindow,
      postCharacterLimit,
      postsUsedInWindow: recentCount,
      freeRemaining,
      nextPostCost: isPaid ? PAID_POST_COST : 0,
      currency: CURRENCY,
      isPaid,
    });
  } catch (err) {
    next(err);
  }
};
