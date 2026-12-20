import express from "express";
import {
  createRepost,
  deleteRepost,
  getPostReposts,
} from "../controllers/repostController.js";
import { authenticate, optionalAuth } from "../middleware/auth.js";

const router = express.Router();

router.post("/", authenticate, createRepost);
router.delete("/:repostId", authenticate, deleteRepost);
router.get("/post/:postId", optionalAuth, getPostReposts);

export default router;
