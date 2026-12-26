import User from "../models/User.js";
import crypto from "crypto";
import { generateAccessToken, generateRefreshToken } from "../middleware/auth.js";
import { logger } from "../utils/logger.js";

const isProd = process.env.NODE_ENV === "production";
// "none" is required for cross-site cookie auth (e.g. Vercel frontend -> Render backend).
// Override with COOKIE_SAMESITE=lax when frontend is same-origin/proxied.
const COOKIE_SAMESITE = process.env.COOKIE_SAMESITE || (isProd ? "none" : "lax");
const COOKIE_SECURE = process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === "true" : isProd;

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: COOKIE_SAMESITE,
  secure: COOKIE_SECURE,
  maxAge: 15 * 60 * 1000, // 15 minutes
};

const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: COOKIE_SAMESITE,
  secure: COOKIE_SECURE,
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

const CLEAR_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: COOKIE_SAMESITE,
  secure: COOKIE_SECURE,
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

    if (user.isDeactivated) {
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
  res.clearCookie("accessToken", CLEAR_COOKIE_OPTIONS);
  res.clearCookie("refreshToken", CLEAR_COOKIE_OPTIONS);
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

    res.clearCookie("accessToken", CLEAR_COOKIE_OPTIONS);
    res.clearCookie("refreshToken", CLEAR_COOKIE_OPTIONS);

    logger.info(`Password changed for user: ${user._id}`);

    return res.json({ success: true, message: "Password changed. Please log in again." });
  } catch (err) {
    next(err);
  }
};

// GET /api/auth/profile - Get current user profile
export const getProfile = async (req, res, next) => {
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

// PUT /api/auth/profile - Update current user profile
export const updateProfile = async (req, res, next) => {
  try {
    const { displayName, username, bio, avatar, coverPhoto } = req.body;
    const userId = req.user.id;

    // Build update object
    const updateData = {};
    if (displayName !== undefined) {
      const cleanDisplayName = String(displayName).trim();
      if (displayName && cleanDisplayName.length === 0) {
        return res.status(400).json({ success: false, message: "Display name cannot be empty." });
      }
      if (cleanDisplayName && !/^[A-Za-z\s]+$/.test(cleanDisplayName)) {
        return res.status(400).json({ success: false, message: "Display name must contain letters only." });
      }
      updateData.displayName = cleanDisplayName;
    }
    if (username !== undefined) {
      const cleanUsername = String(username).trim();
      // Check for duplicate username (excluding current user)
      const existingUser = await User.findOne({ username: cleanUsername });
      if (existingUser && existingUser._id.toString() !== userId) {
        return res.status(409).json({ success: false, message: "Username already taken." });
      }
      // Validate username format
      if (cleanUsername && !/^[A-Za-z]+$/.test(cleanUsername)) {
        return res.status(400).json({ success: false, message: "Username must contain letters only (A-Z)." });
      }
      if (cleanUsername && cleanUsername.length < 3) {
        return res.status(400).json({ success: false, message: "Username must be at least 3 characters." });
      }
      if (cleanUsername && cleanUsername.length > 20) {
        return res.status(400).json({ success: false, message: "Username cannot exceed 20 characters." });
      }
      updateData.username = cleanUsername;
    }
    if (bio !== undefined) {
      if (bio && bio.trim().length > 160) {
        return res.status(400).json({ success: false, message: "Bio cannot exceed 160 characters." });
      }
      updateData.bio = bio;
    }
    if (avatar !== undefined) {
      updateData.avatar = avatar;
    }
    if (coverPhoto !== undefined) {
      updateData.coverPhoto = coverPhoto;
    }

    // Update user
    const updatedUser = await User.findByIdAndUpdate(userId, updateData, { new: true, runValidators: true });
    if (!updatedUser) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    return res.json({ success: true, user: updatedUser.toPublicJSON(), message: "Profile updated." });
  } catch (err) {
    next(err);
  }
};


const makeGoogleUsername = async (base) => {
  const cleaned = String(base || "user").replace(/[^A-Za-z]/g, "").slice(0, 12) || "user";
  for (let i = 0; i < 20; i++) {
    const suffix = i === 0 ? "" : String(Math.floor(Math.random() * 900) + 100);
    const candidate = (cleaned + suffix).slice(0, 20);
    const exists = await User.findOne({ username: candidate });
    if (!exists) return candidate;
  }
  return ("user" + Date.now().toString().slice(-6)).slice(0, 20);
};

// POST /api/auth/google
export const googleAuth = async (req, res, next) => {
  try {
    const credential = String(req.body?.credential || "");
    if (!credential) {
      return res.status(400).json({ success: false, message: "Google credential is required." });
    }

    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      return res.status(500).json({ success: false, message: "Google sign-in is not configured." });
    }

    const tokenRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    const payload = await tokenRes.json().catch(() => null);
    if (!tokenRes.ok || !payload) {
      return res.status(401).json({ success: false, message: "Invalid Google token." });
    }
    if (payload.aud !== clientId) {
      return res.status(401).json({ success: false, message: "Google token audience mismatch." });
    }
    if (String(payload.email_verified) !== "true") {
      return res.status(401).json({ success: false, message: "Google email is not verified." });
    }

    const email = String(payload.email || "").toLowerCase().trim();
    const googleId = String(payload.sub || "");
    const displayName = String(payload.name || "").replace(/[^A-Za-zs]/g, "").trim() || "User";
    const avatar = String(payload.picture || "");

    let user = await User.findOne({ $or: [{ googleId }, { email }] });
    if (user) {
      if (!user.googleId) user.googleId = googleId;
      if (!user.avatar && avatar) user.avatar = avatar;
      if (!user.displayName && displayName) user.displayName = displayName;
      if (user.isDeactivated) {
        return res.status(403).json({ success: false, message: "Account is deactivated." });
      }
      await user.save();
    } else {
      const username = await makeGoogleUsername(displayName || email.split("@")[0]);
      const randomPassword = crypto.randomBytes(24).toString("hex") + "Aa1!";
      user = await User.create({
        email,
        username,
        displayName,
        password: randomPassword,
        avatar,
        googleId,
        emailVerified: true,
      });
    }

    const accessToken = generateAccessToken({ userId: user._id, email: user.email, role: user.role });
    const refreshTokenJwt = generateRefreshToken({ userId: user._id, email: user.email, role: user.role });
    res.cookie("accessToken", accessToken, COOKIE_OPTIONS);
    res.cookie("refreshToken", refreshTokenJwt, REFRESH_COOKIE_OPTIONS);

    logger.info(`User Google auth: ${user._id}`);
    return res.json({ success: true, message: "Login successful.", user: user.toPublicJSON() });
  } catch (err) {
    next(err);
  }
};
