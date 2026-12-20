import express from "express";
import {
  toggleBookmark,
  getUserBookmarks,
} from "../controllers/bookmarkController.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();

router.post("/:postId", authenticate, toggleBookmark);
router.get("/me", authenticate, getUserBookmarks);

export default router;
