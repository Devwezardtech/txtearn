import express from "express";
import {
  getAdminStats,
  getAdminLogs,
} from "../controllers/adminController.js";
import { authenticate, authorize } from "../middleware/auth.js";

const router = express.Router();

router.get("/stats", authenticate, authorize("admin"), getAdminStats);
router.get("/logs", authenticate, authorize("admin"), getAdminLogs);

export default router;
