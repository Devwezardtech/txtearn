import express from "express";
import {
  getMyTransactions,
  getTransactionById,
} from "../controllers/transactionController.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();

router.get("/me", authenticate, getMyTransactions);
router.get("/:transactionId", authenticate, getTransactionById);

export default router;
