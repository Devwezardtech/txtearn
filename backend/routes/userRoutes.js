import express from "express";
import multer from "multer";
import {
  getProfile,
  updateProfile,
  getUserById,
  searchUsers,
  getUserPosts,
  getUserWallets,
  submitSuspensionAppeal,
  uploadMyAvatar,
} from "../controllers/userController.js";
import { authenticate, optionalAuth, authorize } from "../middleware/auth.js";
import { validate } from "../middleware/validation.js";

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

router.get("/me", authenticate, getProfile);
router.put("/me", authenticate, updateProfile);
router.post("/me/avatar", authenticate, upload.single("avatar"), uploadMyAvatar);
router.post("/me/appeal", authenticate, submitSuspensionAppeal);
router.get("/search", optionalAuth, searchUsers);
router.get("/me/wallet", authenticate, getUserWallets);
router.get("/:id/posts", optionalAuth, getUserPosts);
router.get("/:id", optionalAuth, getUserById);
router.get("/", authorize("admin"), (req, res) => {
  res.json({ success: true, message: "List users endpoint" });
});

export default router;
