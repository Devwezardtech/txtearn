import User from "../models/User.js";
import { generateAccessToken, generateRefreshToken } from "../middleware/auth.js";
import { logger } from "../utils/logger.js";

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  maxAge: 15 * 60 * 1000, // 15 minutes
};

const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

// POST /api/auth/register
export const register = async (req, res, next) => {
  try {
    const { email, username, password, displayName } = req.body;

    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email or username already registered.",
      });
    }

    const user = await User.create({
      email,
      username,
      password,
      displayName: displayName || username,
    });

    const accessToken = generateAccessToken({
      userId: user._id,
      email: user.email,
      role: user.role,
    });
    const refreshToken = generateRefreshToken({
      userId: user._id,
      email: user.email,
      role: user.role,
    });

    res.cookie("accessToken", accessToken, COOKIE_OPTIONS);
    res.cookie("refreshToken", refreshToken, REFRESH_COOKIE_OPTIONS);

    logger.info(`User registered: ${user._id}`);

    return res.status(201).json({
      success: true,
      message: "Registration successful.",
      user: user.toPublicJSON(),
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/login
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select("+password");
    if (!user) {
      return res.status(401).json({ success: false, message: "Invalid credentials." });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: "Account is deactivated." });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: "Invalid credentials." });
    }

    const accessToken = generateAccessToken({
      userId: user._id,
      email: user.email,
      role: user.role,
    });
    const refreshToken = generateRefreshToken({
      userId: user._id,
      email: user.email,
      role: user.role,
    });

    res.cookie("accessToken", accessToken, COOKIE_OPTIONS);
    res.cookie("refreshToken", refreshToken, REFRESH_COOKIE_OPTIONS);

    logger.info(`User logged in: ${user._id}`);

    return res.json({
      success: true,
      message: "Login successful.",
      user: user.toPublicJSON(),
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/logout
export const logout = (req, res) => {
  res.clearCookie("accessToken");
  res.clearCookie("refreshToken");
  return res.json({ success: true, message: "Logged out." });
};

// GET /api/auth/me
export const me = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    return res.json({ success: true, user: user.toPublicJSON() });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/refresh
export const refreshToken = async (req, res, next) => {
  try {
    const token = req.cookies.refreshToken;
    if (!token) {
      return res.status(401).json({ success: false, message: "Refresh token required." });
    }

    const jwt = await import("jsonwebtoken");
    const decoded = jwt.verify(
      token,
      process.env.REFRESH_TOKEN_SECRET || "dev-insecure-refresh-secret",
      { issuer: "txt earn", audience: "txt earn app" }
    );

    const accessToken = generateAccessToken({
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
    });

    res.cookie("accessToken", accessToken, COOKIE_OPTIONS);

    return res.json({ success: true, message: "Token refreshed." });
  } catch (err) {
    return res.status(401).json({ success: false, message: "Invalid or expired refresh token." });
  }
};

// POST /api/auth/forgot-password
export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });
    // Always respond the same to prevent email enumeration
    if (user) {
      // In production, integrate an email service to send a reset link.
      logger.info(`Password reset requested for: ${email}`);
    }
    return res.json({
      success: true,
      message: "If an account exists, a reset link has been sent.",
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/reset-password
export const resetPassword = async (req, res, next) => {
  try {
    // Placeholder: requires a valid reset token flow integrated with email service.
    return res.status(501).json({
      success: false,
      message: "Password reset via email is not yet configured. Integrate an email provider to enable.",
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/change-password
export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user.id).select("+password");
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: "Current password is incorrect." });
    }

    user.password = newPassword;
    await user.save();

    res.clearCookie("accessToken");
    res.clearCookie("refreshToken");

    logger.info(`Password changed for user: ${user._id}`);

    return res.json({ success: true, message: "Password changed. Please log in again." });
  } catch (err) {
    next(err);
  }
};
