import Post from "../models/Post.js";
import User from "../models/User.js";
import Like from "../models/Like.js";
import Comment from "../models/Comment.js";
import Repost from "../models/Repost.js";
import Follow from "../models/Follow.js";
import Bookmark from "../models/Bookmark.js";

const POSTS_PER_PAGE = 20;

const resolveType = (req) => {
  if (req.query.type) return req.query.type;
  const p = (req.path || "").toLowerCase();
  if (p.includes("following")) return "following";
  if (p.includes("latest")) return "latest";
  if (p.includes("recommended")) return "recommended";
  if (p.includes("trending")) return "trending";
  return "home";
};

const getFollowedUserIds = async (userId) => {
  // Support both Follow collection and user.following field
  try {
    const followDocs = await Follow.find({ follower: userId }).select("following");
    if (followDocs && followDocs.length > 0) {
      return followDocs.map((f) => f.following).filter(Boolean);
    }
  } catch (_) {
    // Follow model shape may differ; fall back below
  }
  const u = await User.findById(userId).select("following");
  if (u && Array.isArray(u.following)) return u.following;
  return [];
};

const attachUserFlags = async (posts, userId) => {
  if (!userId || !posts.length) {
    return posts.map((p) => ({ ...p, userLiked: false, userBookmarked: false, userReposted: false }));
  }
  const ids = posts.map((p) => p._id);
  const [likes, bookmarks, reposts] = await Promise.all([
    Like.find({
      user: userId,
      post: { $in: ids },
      $or: [{ status: "like" }, { status: { $exists: false } }],
    }).select("post"),
    Bookmark.find({ user: userId, post: { $in: ids } }).select("post"),
    Repost.find({ user: userId, post: { $in: ids } }).select("post"),
  ]);
  const likedSet = new Set(likes.map((l) => String(l.post)));
  const bookmarkedSet = new Set(bookmarks.map((b) => String(b.post)));
  const repostedSet = new Set(reposts.map((r) => String(r.post)));
  return posts.map((p) => {
    const id = String(p._id);
    return {
      ...p,
      userLiked: likedSet.has(id),
      userBookmarked: bookmarkedSet.has(id),
      userReposted: repostedSet.has(id),
    };
  });
};

// =====================
// GET /api/feed (home/latest/following)
// =====================
export const getHomeFeed = async (req, res, next) => {
  try {
    const user = req.user;
    const type = resolveType(req);
    const pageNum = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(req.query.limit, 10) || POSTS_PER_PAGE, 1), 100);
    const skip = (pageNum - 1) * limitNum;
    const q = req.query.q;

    const filter = { isDeleted: false };

    if (type === "following") {
      if (!user) {
        return res.status(401).json({ success: false, message: "Authentication required." });
      }
      const followedIds = await getFollowedUserIds(user.id);
      if (!followedIds.length) {
        return res.json({
          success: true,
          posts: [],
          page: pageNum,
          limit: limitNum,
          total: 0,
          totalPages: 0,
          type,
        });
      }
      filter.user = { $in: followedIds };
    }

    if (q) {
      filter.content = { $regex: String(q), $options: "i" };
    }

    // "Feed" (home) should feel mixed/random like social feeds.
    // "Latest" stays chronological. Search results stay chronological for relevance.
    const shouldRandomize = (type === "home" || type === "feed") && !q;

    let posts = [];
    let total = 0;

    if (shouldRandomize) {
      // Sample a larger recent pool, then shuffle for variety across users.
      const poolLimit = Math.min(Math.max(limitNum * pageNum * 5, 100), 400);
      const postsRaw = await Post.find(filter)
        .populate("user", "username displayName avatar isActive")
        .sort({ createdAt: -1 })
        .limit(poolLimit)
        .lean();

      const active = postsRaw.filter((p) => p.user && p.user.isActive !== false);

      // Light shuffle with recency bias: keep newer posts generally near top but mixed.
      const buckets = [];
      const bucketSize = 10;
      for (let i = 0; i < active.length; i += bucketSize) {
        const bucket = active.slice(i, i + bucketSize);
        for (let j = bucket.length - 1; j > 0; j--) {
          const k = Math.floor(Math.random() * (j + 1));
          [bucket[j], bucket[k]] = [bucket[k], bucket[j]];
        }
        buckets.push(bucket);
      }
      // Also shuffle bucket order slightly (not fully) to avoid strict time blocks.
      for (let i = 0; i < buckets.length - 1; i++) {
        if (Math.random() < 0.35 && buckets[i + 1]) {
          [buckets[i], buckets[i + 1]] = [buckets[i + 1], buckets[i]];
        }
      }
      const mixed = buckets.flat();

      total = mixed.length;
      posts = mixed.slice(skip, skip + limitNum);
    } else {
      const [postsRaw, count] = await Promise.all([
        Post.find(filter)
          .populate("user", "username displayName avatar isActive")
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limitNum)
          .lean(),
        Post.countDocuments(filter),
      ]);
      posts = postsRaw.filter((p) => p.user && p.user.isActive !== false);
      total = count;
    }

    const enhancedPosts = await attachUserFlags(posts, user?.id);

    return res.json({
      success: true,
      posts: enhancedPosts,
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
      type,
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// GET /api/feed/search
// =====================
export const searchPosts = async (req, res, next) => {
  try {
    const { q = "", page = 1, limit = 20 } = req.query;
    if (!String(q).trim()) {
      return res.status(400).json({ success: false, message: "Search query is required." });
    }

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
    const skip = (pageNum - 1) * limitNum;

    const filter = {
      isDeleted: false,
      content: { $regex: String(q), $options: "i" },
    };

    const [postsRaw, total] = await Promise.all([
      Post.find(filter)
        .populate("user", "username displayName avatar isActive")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Post.countDocuments(filter),
    ]);
    const posts = postsRaw.filter((p) => p.user && p.user.isActive !== false);

    return res.json({
      success: true,
      posts,
      query: q,
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// GET /api/feed/trending
// =====================
export const getTrendingFeed = async (req, res, next) => {
  try {
    const pageNum = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(req.query.limit, 10) || POSTS_PER_PAGE, 1), 100);
    const skip = (pageNum - 1) * limitNum;

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const baseFilter = { isDeleted: false, createdAt: { $gte: sevenDaysAgo } };

    const candidatesRaw = await Post.find(baseFilter)
      .populate("user", "username displayName avatar isActive")
      .sort({ createdAt: -1 })
      .limit(Math.max(limitNum * 3, 30))
      .lean();
    const candidates = candidatesRaw.filter((p) => p.user && p.user.isActive !== false);

    const ids = candidates.map((p) => p._id);

    let likeCounts = [];
    let commentCounts = [];
    let repostCounts = [];
    try {
      likeCounts = await Like.aggregate([
        { $match: { post: { $in: ids } } },
        { $group: { _id: "$post", count: { $sum: 1 } } },
      ]);
    } catch (_) {}
    try {
      commentCounts = await Comment.aggregate([
        { $match: { post: { $in: ids }, isDeleted: false } },
        { $group: { _id: "$post", count: { $sum: 1 } } },
      ]);
    } catch (_) {}
    try {
      repostCounts = await Repost.aggregate([
        { $match: { post: { $in: ids } } },
        { $group: { _id: "$post", count: { $sum: 1 } } },
      ]);
    } catch (_) {}

    const likeMap = new Map(likeCounts.map((x) => [String(x._id), x.count]));
    const commentMap = new Map(commentCounts.map((x) => [String(x._id), x.count]));
    const repostMap = new Map(repostCounts.map((x) => [String(x._id), x.count]));

    const scored = candidates.map((post) => {
      const likes = likeMap.get(String(post._id)) ?? post.likesCount ?? 0;
      const comments = commentMap.get(String(post._id)) ?? post.commentsCount ?? 0;
      const reposts = repostMap.get(String(post._id)) ?? post.repostsCount ?? 0;
      const ageInHours = Math.max((Date.now() - new Date(post.createdAt).getTime()) / (1000 * 60 * 60), 0);
      const recencyFactor = Math.max(0.1, 1 - ageInHours / (7 * 24));
      const trendingScore = (likes + comments * 2 + reposts * 3) * recencyFactor;
      return {
        ...post,
        likesCount: likes,
        commentsCount: comments,
        repostsCount: reposts,
        trendingScore,
      };
    });

    scored.sort((a, b) => b.trendingScore - a.trendingScore || new Date(b.createdAt) - new Date(a.createdAt));
    const paged = scored.slice(skip, skip + limitNum);
    const total = await Post.countDocuments(baseFilter);
    const enhanced = await attachUserFlags(paged, req.user?.id);

    return res.json({
      success: true,
      posts: enhanced,
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
      type: "trending",
    });
  } catch (err) {
    next(err);
  }
};

// =====================
// GET /api/feed/recommended
// =====================
export const getRecommendedFeed = async (req, res, next) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ success: false, message: "Authentication required for recommended feed." });
    }

    const pageNum = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(req.query.limit, 10) || POSTS_PER_PAGE, 1), 100);
    const skip = (pageNum - 1) * limitNum;

    const followedIds = await getFollowedUserIds(user.id);

    const [followedPosts, popularPosts] = await Promise.all([
      followedIds.length
        ? Post.find({ user: { $in: followedIds }, isDeleted: false })
            .populate("user", "username displayName avatar isActive")
            .sort({ createdAt: -1 })
            .limit(limitNum * 2)
            .lean()
        : Promise.resolve([]),
      Post.find({ isDeleted: false })
        .populate("user", "username displayName avatar isActive")
        .sort({ createdAt: -1, likesCount: -1 })
        .limit(limitNum * 2)
        .lean(),
    ]);

    const seen = new Set();
    const combined = [];
    for (const p of [...followedPosts, ...popularPosts]) {
      if (!p.user || p.user.isActive === false) continue;
      const id = String(p._id);
      if (seen.has(id)) continue;
      seen.add(id);
      combined.push(p);
    }

    const followedSet = new Set(followedIds.map((id) => String(id)));
    const scored = combined.map((post) => {
      let relevanceScore = 0;
      const authorId = post.user?._id ? String(post.user._id) : String(post.user);
      if (followedSet.has(authorId)) relevanceScore += 10;
      const hoursAgo = (Date.now() - new Date(post.createdAt).getTime()) / (1000 * 60 * 60);
      if (hoursAgo < 24) relevanceScore += 10;
      else if (hoursAgo < 72) relevanceScore += 5;
      else relevanceScore += 1;
      relevanceScore += Math.min(post.likesCount || 0, 20);
      relevanceScore += Math.min(post.commentsCount || 0, 10);
      relevanceScore += Math.min(post.repostsCount || 0, 15);
      return { ...post, relevanceScore };
    });

    scored.sort((a, b) => b.relevanceScore - a.relevanceScore || new Date(b.createdAt) - new Date(a.createdAt));
    const paged = scored.slice(skip, skip + limitNum);
    const enhanced = await attachUserFlags(paged, user.id);

    return res.json({
      success: true,
      posts: enhanced,
      page: pageNum,
      limit: limitNum,
      total: scored.length,
      totalPages: Math.ceil(scored.length / limitNum),
      type: "recommended",
    });
  } catch (err) {
    next(err);
  }
};
