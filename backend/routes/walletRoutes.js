import express from "express";
import {
  getMyWallet,
  creditWallet,
  debitWallet,
} from "../controllers/walletController.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();

router.get("/me", authenticate, getMyWallet);
router.post("/credit", authenticate, creditWallet);
router.post("/debit", authenticate, debitWallet);

export default router;
