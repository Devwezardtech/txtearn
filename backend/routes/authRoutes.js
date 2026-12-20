import express from "express";
import {
  register,
  login,
  logout,
  me,
  refreshToken,
  forgotPassword,
  resetPassword,
  changePassword,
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

router.post("/register", registerValidator, validate, register);
router.post("/login", loginValidator, validate, login);
router.post("/logout", logout);
router.get("/me", authenticate, me);
router.post("/refresh", refreshToken);
router.post("/forgot-password", forgotPasswordValidator, validate, forgotPassword);
router.post("/reset-password", resetPasswordValidator, validate, resetPassword);
router.post("/change-password", authenticate, changePasswordValidator, validate, changePassword);

export default router;
