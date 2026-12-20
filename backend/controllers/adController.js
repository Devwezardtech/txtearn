import AdImpression from "../models/AdImpression.js";

// GET /api/ads
export const getAdImpressions = async (req, res, next) => {
  try {
    const { postId } = req.query;
    const filter = {};
    if (postId) filter.post = postId;
    const impressions = await AdImpression.find(filter)
      .populate("user", "username")
      .sort({ createdAt: -1 })
      .limit(100);
    return res.json({ success: true, impressions });
  } catch (err) {
    next(err);
  }
};

// POST /api/ads
export const recordAdImpression = async (req, res, next) => {
  try {
    const { postId, campaignId, revenue = 0, currency = "USD" } = req.body;
    const userId = req.user ? req.user.id : null;

    const impression = await AdImpression.create({
      post: postId,
      user: userId,
      campaign: campaignId || null,
      revenue,
      currency,
    });

    return res.status(201).json({ success: true, impression });
  } catch (err) {
    next(err);
  }
};
