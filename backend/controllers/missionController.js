import ReaderMission from "../models/ReaderMission.js";
import ReaderReward from "../models/ReaderReward.js";
import Wallet from "../models/Wallet.js";
import Transaction from "../models/Transaction.js";

const ACTIVITY_REWARD = 0.01; // per valid activity, illustrative only

const getCurrentPeriod = () => {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start, end };
};

// GET /api/missions/me
export const getMyMission = async (req, res, next) => {
  try {
    const { start, end } = getCurrentPeriod();
    let mission = await ReaderMission.findOne({ user: req.user.id, periodStart: start, periodEnd: end });
    if (!mission) {
      mission = await ReaderMission.create({ user: req.user.id, periodStart: start, periodEnd: end });
    }
    return res.json({ success: true, mission });
  } catch (err) {
    next(err);
  }
};

// GET /api/missions/me/progress
export const getMissionProgress = async (req, res, next) => {
  try {
    const { start, end } = getCurrentPeriod();
    const mission = await ReaderMission.findOne({ user: req.user.id, periodStart: start, periodEnd: end });
    if (!mission) {
      return res.json({ success: true, activitiesCount: 0, targetMin: 10, targetMax: 100, completed: false });
    }
    return res.json({
      success: true,
      activitiesCount: mission.activitiesCount,
      targetMin: mission.targetMin,
      targetMax: mission.targetMax,
      completed: mission.completed,
      rewardClaimed: mission.rewardClaimed,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/missions/activity
export const recordActivity = async (req, res, next) => {
  try {
    const { start, end } = getCurrentPeriod();
    let mission = await ReaderMission.findOne({ user: req.user.id, periodStart: start, periodEnd: end });
    if (!mission) {
      mission = await ReaderMission.create({ user: req.user.id, periodStart: start, periodEnd: end });
    }

    if (mission.activitiesCount >= mission.targetMax) {
      return res.status(400).json({ success: false, message: "Daily activity maximum reached." });
    }

    mission.activitiesCount += 1;
    if (mission.activitiesCount >= mission.targetMin) mission.completed = true;
    await mission.save();

    return res.json({ success: true, message: "Activity recorded.", mission });
  } catch (err) {
    next(err);
  }
};

// POST /api/missions/claim-reward
export const claimReward = async (req, res, next) => {
  try {
    const { start, end } = getCurrentPeriod();
    const mission = await ReaderMission.findOne({ user: req.user.id, periodStart: start, periodEnd: end });
    if (!mission) {
      return res.status(404).json({ success: false, message: "Mission not found." });
    }
    if (!mission.completed) {
      return res.status(400).json({ success: false, message: "Mission not yet completed." });
    }
    if (mission.rewardClaimed) {
      return res.status(400).json({ success: false, message: "Reward already claimed." });
    }

    mission.rewardClaimed = true;
    await mission.save();

    const reward = await ReaderReward.create({
      user: req.user.id,
      mission: mission._id,
      amount: ACTIVITY_REWARD,
      status: "pending",
    });

    return res.json({ success: true, message: "Reward claimed.", reward });
  } catch (err) {
    next(err);
  }
};
