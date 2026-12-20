import express from "express";
import {
  createBoostCampaign,
  getMyBoostCampaigns,
  getBoostCampaignById,
  cancelBoostCampaign,
  getBoostStats,
} from "../controllers/boostController.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();

router.post("/", authenticate, createBoostCampaign);
router.get("/me", authenticate, getMyBoostCampaigns);
router.get("/:campaignId", authenticate, getBoostCampaignById);
router.post("/:campaignId/cancel", authenticate, cancelBoostCampaign);
router.get("/stats", authenticate, getBoostStats);

export default router;
