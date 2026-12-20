import express from "express";
import {
  getProfile,
  updateProfile,
  getUserById,
  searchUsers,
  getUserPosts,
  getUserWallets,
} from "../controllers/userController.js";
import { authenticate, optionalAuth, authorize } from "../middleware/auth.js";
import { validate } from "../middleware/validation.js";

const router = express.Router();

router.get("/me", authenticate, getProfile);
router.put("/me", authenticate, updateProfile);
router.get("/:id", optionalAuth, getUserById);
router.get("/search", optionalAuth, searchUsers);
router.get("/:id/posts", optionalAuth, getUserPosts);
router.get("/me/wallet", authenticate, getUserWallets);
router.get("/", authorize("admin"), (req, res) => {
  res.json({ success: true, message: "List users endpoint" });
});

export default router;
