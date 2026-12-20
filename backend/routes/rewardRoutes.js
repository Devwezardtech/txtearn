import express from "express";
import {
  getMyRewards,
  claimReward,
} from "../controllers/rewardController.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();

router.get("/me", authenticate, getMyRewards);
router.post("/:rewardId/claim", authenticate, claimReward);

export default router;
