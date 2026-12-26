import express from "express";
import {
  getRevenueStatus,
  finalizeRevenue,
  getImpressionBreakdown,
} from "../controllers/revenueController.js";
import { authenticate, authorize } from "../middleware/auth.js";

const router = express.Router();

// GET /api/revenue/status - Revenue summary (authenticated users)
router.get("/status", authenticate, getRevenueStatus);

// POST /api/revenue/finalize - Finalize revenue (admin only)
router.post("/finalize", authenticate, authorize("admin"), finalizeRevenue);

// GET /api/revenue/impressions - Impression breakdown
router.get("/impressions", authenticate, getImpressionBreakdown);

export default router;