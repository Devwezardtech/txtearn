import express from "express";
import {
  getMyMission,
  getMissionProgress,
  getMissionHistory,
  getEligibleActivities,
  recordActivity,
  claimReward,
} from "../controllers/missionController.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();

router.get("/me", authenticate, getMyMission);
router.get("/me/progress", authenticate, getMissionProgress);
router.get("/history", authenticate, getMissionHistory);
router.get("/eligible-activities", authenticate, getEligibleActivities);
router.post("/activity", authenticate, recordActivity);
router.post("/claim-reward", authenticate, claimReward);

export default router;
