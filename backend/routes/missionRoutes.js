import express from "express";
import {
  getMyMission,
  getMissionProgress,
  recordActivity,
  claimReward,
} from "../controllers/missionController.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();

router.get("/me", authenticate, getMyMission);
router.get("/me/progress", authenticate, getMissionProgress);
router.post("/activity", authenticate, recordActivity);
router.post("/claim-reward", authenticate, claimReward);

export default router;
