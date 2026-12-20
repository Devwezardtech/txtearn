import express from "express";
import {
  recordPostView,
  getPostViews,
} from "../controllers/viewController.js";
import { authenticate, optionalAuth } from "../middleware/auth.js";

const router = express.Router();

router.post("/", optionalAuth, recordPostView);
router.get("/post/:postId", optionalAuth, getPostViews);

export default router;
