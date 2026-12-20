import express from "express";
import {
  getMyEarnings,
  getEarningById,
  finalizeEarnings,
} from "../controllers/earningController.js";
import { authenticate, authorize } from "../middleware/auth.js";

const router = express.Router();

router.get("/me", authenticate, getMyEarnings);
router.get("/:earningId", authenticate, getEarningById);
router.post("/finalize", authorize("admin"), finalizeEarnings);

export default router;
