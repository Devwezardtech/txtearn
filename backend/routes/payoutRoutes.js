import express from "express";
import {
  requestPayout,
  getMyPayouts,
  getPayoutById,
  cancelPayout,
  adminProcessPayout,
} from "../controllers/payoutController.js";
import { authenticate, authorize } from "../middleware/auth.js";

const router = express.Router();

router.post("/request", authenticate, requestPayout);
router.get("/me", authenticate, getMyPayouts);
router.get("/:payoutId", authenticate, getPayoutById);
router.post("/:payoutId/cancel", authenticate, cancelPayout);
router.post("/:payoutId/process", authorize("admin"), adminProcessPayout);

export default router;
