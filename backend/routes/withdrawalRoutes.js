import express from "express";
import {
  requestWithdrawal,
  getMyWithdrawals,
  getWithdrawalById,
  processWithdrawal,
  failWithdrawal,
} from "../controllers/withdrawalController.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();

// POST /api/withdrawals/request - Create withdrawal request
router.post("/request", authenticate, requestWithdrawal);

// GET /api/withdrawals/me - Get user's withdrawal requests
router.get("/me", authenticate, getMyWithdrawals);

// GET /api/withdrawals/:withdrawalId - Get specific withdrawal request
router.get("/:withdrawalId", authenticate, getWithdrawalById);

// POST /api/withdrawals/:withdrawalId/process - Admin process withdrawal
router.post("/:withdrawalId/process", authenticate, processWithdrawal);

// POST /api/withdrawals/:withdrawalId/fail - Mark withdrawal as failed (admin)
router.post("/:withdrawalId/fail", authenticate, failWithdrawal);

export default router;