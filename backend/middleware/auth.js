import jwt from "jsonwebtoken";
import { logger } from "../utils/logger.js";

const ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET;
const REFRESH_TOKEN_SECRET = process.env.REFRESH_TOKEN_SECRET;

if (!ACCESS_TOKEN_SECRET || !REFRESH_TOKEN_SECRET) {
  logger.warn(
    "ACCESS_TOKEN_SECRET or REFRESH_TOKEN_SECRET not set. Using insecure defaults for development only."
  );
}

export const generateAccessToken = (payload) => {
  return jwt.sign(payload, ACCESS_TOKEN_SECRET || "dev-insecure-access-secret", {
    expiresIn: process.env.ACCESS_TOKEN_EXPIRY || "15m",
    issuer: "txt earn",
    audience: "txt earn app",
  });
};

export const generateRefreshToken = (payload) => {
  return jwt.sign(payload, REFRESH_TOKEN_SECRET || "dev-insecure-refresh-secret", {
    expiresIn: process.env.REFRESH_TOKEN_EXPIRY || "7d",
    issuer: "txt earn",
    audience: "txt earn app",
  });
};

// Authentication middleware: verify access token from cookie or Authorization header
export const authenticate = (req, res, next) => {
  try {
    let token = null;

    // Prefer secure httpOnly cookie
    if (req.cookies && req.cookies.accessToken) {
      token = req.cookies.accessToken;
    } else if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer ")
    ) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please log in.",
      });
    }

    const decoded = jwt.verify(token, ACCESS_TOKEN_SECRET || "dev-insecure-access-secret", {
      issuer: "txt earn",
      audience: "txt earn app",
    });

    req.user = {
      id: decoded.userId || decoded.id,
      email: decoded.email,
      role: decoded.role || "user",
    };

    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Session expired. Please log in again.",
        code: "TOKEN_EXPIRED",
      });
    }
    if (err.name === "JsonWebTokenError") {
      return res.status(401).json({
        success: false,
        message: "Invalid token.",
      });
    }
    logger.error("Authentication error:", err);
    return res.status(500).json({
      success: false,
      message: "Authentication error.",
    });
  }
};

// Authorization middleware: restrict by role
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to perform this action.",
      });
    }
    next();
  };
};

// Optional authentication (does not fail if no token)
export const optionalAuth = (req, res, next) => {
  try {
    let token = null;
    if (req.cookies && req.cookies.accessToken) {
      token = req.cookies.accessToken;
    } else if (req.headers.authorization && req.headers.authorization.startsWith("Bearer ")) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (token) {
      const decoded = jwt.verify(token, ACCESS_TOKEN_SECRET || "dev-insecure-access-secret", {
        issuer: "txt earn",
        audience: "txt earn app",
      });
      req.user = {
        id: decoded.userId || decoded.id,
        email: decoded.email,
        role: decoded.role || "user",
      };
    }
    next();
  } catch (err) {
    // Ignore token errors for optional auth
    next();
  }
};

export { ACCESS_TOKEN_SECRET, REFRESH_TOKEN_SECRET };
