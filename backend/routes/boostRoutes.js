import express from "express";
import {
  createBoostCampaign,
  getMyBoostCampaigns,
  getBoostCampaignById,
  cancelBoostCampaign,
  getBoostStats,
  verifyBoostPayment,
  payBoostCampaign,
  getBoostConfig,
} from "../controllers/boostController.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();

router.get("/config", authenticate, getBoostConfig);
router.post("/", authenticate, createBoostCampaign);
router.get("/me", authenticate, getMyBoostCampaigns);
router.get("/:campaignId", authenticate, getBoostCampaignById);
router.post("/:campaignId/pay", authenticate, payBoostCampaign);
router.post("/:campaignId/cancel", authenticate, cancelBoostCampaign);
router.get("/stats", authenticate, getBoostStats);
// Protected: only admin can verify payment (payment-provider callback in production)
router.post("/:campaignId/verify-payment", authenticate, verifyBoostPayment);

export default router;
