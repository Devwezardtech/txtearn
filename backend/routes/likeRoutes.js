import express from "express";
import {
  toggleLike,
  getPostLikes,
  getCommentLikes,
} from "../controllers/likeController.js";
import { authenticate, optionalAuth } from "../middleware/auth.js";

const router = express.Router();

router.post("/", authenticate, toggleLike);
router.get("/post/:postId", optionalAuth, getPostLikes);
router.get("/comment/:commentId", optionalAuth, getCommentLikes);

export default router;
