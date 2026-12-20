import express from "express";
import {
  createReport,
  getMyReports,
  getAllReports,
  reviewReport,
} from "../controllers/reportController.js";
import { authenticate, authorize } from "../middleware/auth.js";

const router = express.Router();

router.post("/", authenticate, createReport);
router.get("/me", authenticate, getMyReports);
router.get("/", authorize("admin"), getAllReports);
router.post("/:reportId/review", authorize("admin"), reviewReport);

export default router;
