import express from "express";
import { recordPlatformAdView, getAdsConfig } from "../controllers/adController.js";
import { optionalAuth } from "../middleware/auth.js";

const router = express.Router();

router.get("/config", getAdsConfig);
// Public: records platform feed ad view (visitors + logged-in users)
router.post("/platform-view", optionalAuth, recordPlatformAdView);

export default router;
