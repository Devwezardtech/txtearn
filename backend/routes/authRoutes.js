import express from "express";
import rateLimit from "express-rate-limit";
import {
  register,
  login,
  logout,
  me,
  refreshToken,
  forgotPassword,
  resetPassword,
  changePassword,
  getProfile,
  updateProfile,
  googleAuth,
} from "../controllers/authController.js";
import { authenticate, optionalAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validation.js";
import {
  registerValidator,
  loginValidator,
  changePasswordValidator,
  forgotPasswordValidator,
  resetPasswordValidator,
} from "../validators/userValidator.js";

const router = express.Router();

// Strict limiter for brute-force-sensitive auth actions only (not /me or /refresh)
const authActionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many authentication attempts, please try again later." },
});

router.post("/register", authActionLimiter, registerValidator, validate, register);
router.post("/login", authActionLimiter, loginValidator, validate, login);
router.post("/google", authActionLimiter, googleAuth);
router.post("/logout", logout);
router.get("/me", authenticate, me);
router.post("/refresh", refreshToken);
router.post("/forgot-password", authActionLimiter, forgotPasswordValidator, validate, forgotPassword);
router.post("/reset-password", authActionLimiter, resetPasswordValidator, validate, resetPassword);
router.post("/change-password", authActionLimiter, authenticate, changePasswordValidator, validate, changePassword);
router.get("/profile", authenticate, getProfile);
router.put("/profile", authenticate, updateProfile);

export default router;
