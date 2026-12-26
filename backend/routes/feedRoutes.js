import express from "express";
import {
  getHomeFeed,
  searchPosts,
  getTrendingFeed,
  getRecommendedFeed,
} from "../controllers/feedController.js";
import { authenticate, optionalAuth } from "../middleware/auth.js";

const router = express.Router();

// Home feed - default: global recent posts
router.get("/", optionalAuth, getHomeFeed);
router.get("/home", optionalAuth, getHomeFeed);

// Following feed - posts from accounts user follows
router.get("/following", authenticate, getHomeFeed);

// Latest feed - chronological order
router.get("/latest", optionalAuth, getHomeFeed);

// Trending feed
router.get("/trending", optionalAuth, getTrendingFeed);

// Recommended feed (requires auth)
router.get("/recommended", authenticate, getRecommendedFeed);

// Search posts
router.post("/search", optionalAuth, searchPosts);

export default router;