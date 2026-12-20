import express from "express";
import {
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
} from "../controllers/notificationController.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();

router.get("/me", authenticate, getMyNotifications);
router.put("/:notificationId/read", authenticate, markNotificationRead);
router.put("/me/read-all", authenticate, markAllNotificationsRead);
router.delete("/:notificationId", authenticate, deleteNotification);

export default router;
