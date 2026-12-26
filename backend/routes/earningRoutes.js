import express from "express";
import {
  getMyEarnings,
  getEarningById,
  getEarningsDashboard,
  finalizeEarnings,
  getMyViewsStats,
} from "../controllers/earningController.js";
import { authenticate, authorize } from "../middleware/auth.js";

const router = express.Router();

router.get("/me", authenticate, getMyEarnings);
router.get("/dashboard", authenticate, getEarningsDashboard);
router.get("/views-stats", authenticate, getMyViewsStats);
router.get("/:earningId", authenticate, getEarningById);
router.post("/finalize", authorize("admin"), finalizeEarnings);

export default router;
