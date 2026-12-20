import express from "express";
import {
  getAdImpressions,
  recordAdImpression,
} from "../controllers/adController.js";
import { authenticate, optionalAuth, authorize } from "../middleware/auth.js";

const router = express.Router();

router.get("/", optionalAuth, getAdImpressions);
router.post("/", optionalAuth, recordAdImpression);
router.get("/admin", authorize("admin"), (req, res) => {
  res.json({ success: true, message: "Admin ad stats endpoint" });
});

export default router;
