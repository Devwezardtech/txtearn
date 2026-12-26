import express from "express";
import {
  createRepost,
  deleteRepost,
  getPostReposts,
  getUserReposts,
} from "../controllers/repostController.js";
import { authenticate, optionalAuth } from "../middleware/auth.js";

const router = express.Router();

router.post("/", authenticate, createRepost);
router.delete("/:repostId", authenticate, deleteRepost);
router.get("/post/:postId", optionalAuth, getPostReposts);
router.get("/user/:userId", optionalAuth, getUserReposts);

export default router;
