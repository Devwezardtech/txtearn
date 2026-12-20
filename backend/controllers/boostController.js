import BoostCampaign from "../models/BoostCampaign.js";
import Post from "../models/Post.js";

// POST /api/boost
export const createBoostCampaign = async (req, res, next) => {
  try {
    const { postId, budget } = req.body;

    const post = await Post.findById(postId);
    if (!post || post.isDeleted) {
      return res.status(404).json({ success: false, message: "Post not found." });
    }
    if (post.user.toString() !== req.user.id) {
      return res.status(403).json({ success: false, message: "Not authorized to boost this post." });
    }

    const campaign = await BoostCampaign.create({
      advertiser: req.user.id,
      post: postId,
      budget,
      spent: 0,
      status: "active",
    });

    post.isBoosted = true;
    post.boostCampaign = campaign._id;
    await post.save();

    return res.status(201).json({ success: true, message: "Boost campaign created.", campaign });
  } catch (err) {
    next(err);
  }
};

// GET /api/boost/me
export const getMyBoostCampaigns = async (req, res, next) => {
  try {
    const campaigns = await BoostCampaign.find({ advertiser: req.user.id }).populate("post", "content").sort({ createdAt: -1 });
    return res.json({ success: true, campaigns });
  } catch (err) {
    next(err);
  }
};

// GET /api/boost/:campaignId
export const getBoostCampaignById = async (req, res, next) => {
  try {
    const campaign = await BoostCampaign.findOne({
      _id: req.params.campaignId,
      advertiser: req.user.id,
    }).populate("post", "content");
    if (!campaign) {
      return res.status(404).json({ success: false, message: "Campaign not found." });
    }
    return res.json({ success: true, campaign });
  } catch (err) {
    next(err);
  }
};

// POST /api/boost/:campaignId/cancel
export const cancelBoostCampaign = async (req, res, next) => {
  try {
    const campaign = await BoostCampaign.findOne({
      _id: req.params.campaignId,
      advertiser: req.user.id,
    });
    if (!campaign) {
      return res.status(404).json({ success: false, message: "Campaign not found." });
    }
    if (campaign.status === "cancelled" || campaign.status === "refunded") {
      return res.status(400).json({ success: false, message: "Campaign already cancelled." });
    }

    const unused = campaign.budget - campaign.spent;
    campaign.status = "cancelled";
    campaign.refundAmount = unused > 0 ? unused : 0;
    await campaign.save();

    const post = await Post.findById(campaign.post);
    if (post) {
      post.isBoosted = false;
      post.boostCampaign = null;
      await post.save();
    }

    return res.json({
      success: true,
      message: "Campaign cancelled.",
      refundAmount: campaign.refundAmount,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/boost/stats
export const getBoostStats = async (req, res, next) => {
  try {
    const campaigns = await BoostCampaign.find({ advertiser: req.user.id });
    const totalBudget = campaigns.reduce((s, c) => s + c.budget, 0);
    const totalSpent = campaigns.reduce((s, c) => s + c.spent, 0);
    return res.json({
      success: true,
      totalCampaigns: campaigns.length,
      active: campaigns.filter((c) => c.status === "active").length,
      totalBudget,
      totalSpent,
    });
  } catch (err) {
    next(err);
  }
};
