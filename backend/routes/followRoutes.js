import express from "express";
import {
  followUser,
  unfollowUser,
  getFollowers,
  getFollowing,
  checkFollowStatus,
} from "../controllers/followController.js";
import { authenticate, optionalAuth } from "../middleware/auth.js";

const router = express.Router();

router.post("/:userId/follow", authenticate, followUser);
router.post("/:userId/unfollow", authenticate, unfollowUser);
router.get("/:userId/followers", optionalAuth, getFollowers);
router.get("/:userId/following", optionalAuth, getFollowing);
router.get("/:userId/status", optionalAuth, checkFollowStatus);

export default router;
