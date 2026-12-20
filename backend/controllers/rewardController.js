import ReaderReward from "../models/ReaderReward.js";

// GET /api/rewards/me
export const getMyRewards = async (req, res, next) => {
  try {
    const rewards = await ReaderReward.find({ user: req.user.id }).sort({ createdAt: -1 });
    return res.json({ success: true, rewards });
  } catch (err) {
    next(err);
  }
};

// POST /api/rewards/:rewardId/claim
export const claimReward = async (req, res, next) => {
  try {
    const reward = await ReaderReward.findOne({ _id: req.params.rewardId, user: req.user.id });
    if (!reward) {
      return res.status(404).json({ success: false, message: "Reward not found." });
    }
    if (reward.status !== "pending") {
      return res.status(400).json({ success: false, message: "Reward already processed." });
    }
    reward.status = "paid";
    reward.paidAt = new Date();
    await reward.save();
    return res.json({ success: true, message: "Reward paid.", reward });
  } catch (err) {
    next(err);
  }
};
