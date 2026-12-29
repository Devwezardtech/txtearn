import express from "express";
import {
  getAdminStats,
  getAdminLogs,
  getAdminUsers,
  getAdminUserDetails,
  suspendUser,
  banUser,
  restoreUser,
  getAdminPosts,
  deletePost,
  getAdConfig,
  updateAdConfig,
  getCreatorsEarnings,
  getReaderMissions,
  getBoostCampaigns,
  getAdminTransactions,
  getPlatformConfig,
  updatePlatformConfig,
  getAdminWithdrawals,
  confirmAdminWithdrawal,
  rejectAdminWithdrawal,
} from "../controllers/adminController.js";
import { authenticate, authorize } from "../middleware/auth.js";

const router = express.Router();

router.get("/stats", authenticate, authorize("admin"), getAdminStats);
router.get("/logs", authenticate, authorize("admin"), getAdminLogs);
router.get("/config", authenticate, authorize("admin"), getPlatformConfig);
router.post("/config", authenticate, authorize("admin"), updatePlatformConfig);

router.get("/users", authenticate, authorize("admin"), getAdminUsers);
router.get("/users/:userId", authenticate, authorize("admin"), getAdminUserDetails);
router.post("/users/:userId/suspend", authenticate, authorize("admin"), suspendUser);
router.post("/users/:userId/ban", authenticate, authorize("admin"), banUser);
router.post("/users/:userId/restore", authenticate, authorize("admin"), restoreUser);

router.get("/posts", authenticate, authorize("admin"), getAdminPosts);
router.post("/posts/:postId/delete", authenticate, authorize("admin"), deletePost);

router.get("/ads/config", authenticate, authorize("admin"), getAdConfig);
router.post("/ads/config", authenticate, authorize("admin"), updateAdConfig);
router.get("/creators/earnings", authenticate, authorize("admin"), getCreatorsEarnings);
router.get("/rewards/missions", authenticate, authorize("admin"), getReaderMissions);
router.get("/boost/campaigns", authenticate, authorize("admin"), getBoostCampaigns);
router.get("/transactions", authenticate, authorize("admin"), getAdminTransactions);
router.get("/withdrawals", authenticate, authorize("admin"), getAdminWithdrawals);
router.post("/withdrawals/:withdrawalId/confirm", authenticate, authorize("admin"), confirmAdminWithdrawal);
router.post("/withdrawals/:withdrawalId/reject", authenticate, authorize("admin"), rejectAdminWithdrawal);

export default router;
