import express from "express";
import {
  getMyRewards,
  claimReward,
  processRewardPayout,
  getPoolStatus,
} from "../controllers/rewardController.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();

router.get("/me", authenticate, getMyRewards);
router.get("/pool-status", authenticate, getPoolStatus);
router.post("/:rewardId/claim", authenticate, claimReward);
// Protected: only admin can process payout (payout-provider callback in production)
router.post("/:rewardId/payout", authenticate, processRewardPayout);

export default router;
