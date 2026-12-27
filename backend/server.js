import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import { createServer } from "http";
import { Server as IOServer } from "socket.io";

import connectDB from "./config/db.js";
import { initSocket } from "./config/socket.js";
import errorHandler from "./middleware/errorHandler.js";
import notFound from "./middleware/notFound.js";
import apiRoutes from "./routes/index.js";
import { logger } from "./utils/logger.js";

dotenv.config();

const app = express();
app.set("trust proxy", 1);

const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const corsOrigin = (origin, callback) => {
  // Allow non-browser clients / same-origin server-side calls with no Origin header.
  if (!origin) return callback(null, true);
  if (allowedOrigins.includes(origin)) return callback(null, true);
  return callback(new Error(`CORS blocked for origin: ${origin}`));
};

const httpServer = createServer(app);
const io = new IOServer(httpServer, {
  cors: {
    origin: corsOrigin,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  },
});
initSocket(io);

const PORT = process.env.PORT || 5000;

// Attach io to request so controllers can emit socket events
app.set("io", io);

// --- Middleware ---
app.use(helmet());
app.use(
  cors({
    origin: corsOrigin,
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));
app.use(cookieParser());

// Global rate limiter
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // limit each IP per windowMs (SPA makes several requests per page)
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many requests, please try again later." },
});
app.use(globalLimiter);

// --- Health endpoint ---
app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "TxtEarn API is healthy",
    service: "txt earn backend",
    timestamp: new Date().toISOString(),
    env: process.env.NODE_ENV || "development",
  });
});

// --- Routes ---
app.use("/api/auth", apiRoutes.auth);
app.use("/api/users", apiRoutes.users);
app.use("/api/posts", apiRoutes.posts);
app.use("/api/comments", apiRoutes.comments);
app.use("/api/likes", apiRoutes.likes);
app.use("/api/follows", apiRoutes.follows);
app.use("/api/reposts", apiRoutes.reposts);
app.use("/api/bookmarks", apiRoutes.bookmarks);
app.use("/api/views", apiRoutes.views);
app.use("/api/ads", apiRoutes.ads);
app.use("/api/earnings", apiRoutes.earnings);
app.use("/api/missions", apiRoutes.missions);
app.use("/api/rewards", apiRoutes.rewards);
app.use("/api/boost", apiRoutes.boost);
app.use("/api/feed", apiRoutes.feed);
app.use("/api/revenue", apiRoutes.revenue);
app.use("/api/withdrawals", apiRoutes.withdrawals);
app.use("/api/wallets", apiRoutes.wallets);
app.use("/api/transactions", apiRoutes.transactions);
app.use("/api/payouts", apiRoutes.payouts);
app.use("/api/notifications", apiRoutes.notifications);
app.use("/api/messages", apiRoutes.messages);
app.use("/api/reports", apiRoutes.reports);
app.use("/api/admin", apiRoutes.admin);
app.use("/api/settings", apiRoutes.settings);

// Socket.io connection handling (minimal presence)
const onlineUsers = new Map(); // userId -> connection count
const emitPresence = (userId, isOnline) => {
  io.emit("presence:update", { userId: String(userId), isOnline: !!isOnline });
};

io.on("connection", (socket) => {
  logger.info(`Socket connected: ${socket.id}`);

  socket.on("joinRoom", (roomId) => {
    socket.join(roomId);
    if (typeof roomId === "string" && roomId.startsWith("user:")) {
      const userId = roomId.slice("user:".length);
      if (userId) {
        socket.data.userId = String(userId);
        const prev = onlineUsers.get(String(userId)) || 0;
        onlineUsers.set(String(userId), prev + 1);
        if (prev === 0) emitPresence(userId, true);
      }
    }
    logger.debug(`Socket ${socket.id} joined room ${roomId}`);
  });

  socket.on("leaveRoom", (roomId) => {
    socket.leave(roomId);
    if (typeof roomId === "string" && roomId.startsWith("user:")) {
      const userId = roomId.slice("user:".length);
      if (userId && socket.data?.userId === String(userId)) {
        const prev = onlineUsers.get(String(userId)) || 0;
        const next = Math.max(0, prev - 1);
        if (next === 0) {
          onlineUsers.delete(String(userId));
          emitPresence(userId, false);
        } else {
          onlineUsers.set(String(userId), next);
        }
        socket.data.userId = null;
      }
    }
  });

  socket.on("presence:query", (userIds = []) => {
    const ids = Array.isArray(userIds) ? userIds.map(String).filter(Boolean) : [];
    const onlineUserIds = ids.filter((id) => (onlineUsers.get(id) || 0) > 0);
    socket.emit("presence:state", { onlineUserIds });
  });

  socket.on("disconnect", () => {
    const userId = socket.data?.userId;
    if (userId) {
      const prev = onlineUsers.get(String(userId)) || 0;
      const next = Math.max(0, prev - 1);
      if (next === 0) {
        onlineUsers.delete(String(userId));
        emitPresence(userId, false);
      } else {
        onlineUsers.set(String(userId), next);
      }
    }
    logger.info(`Socket disconnected: ${socket.id}`);
  });
});

// --- 404 ---
app.use(notFound);

// --- Centralized error handler ---
app.use(errorHandler);

connectDB()
  .then(() => {
    httpServer.listen(PORT, () => {
      logger.info(`Server running on port ${PORT} in ${process.env.NODE_ENV || "development"} mode`);
    });
  })
  .catch((err) => {
    logger.error("Failed to start server:", err);
    process.exit(1);
  });

// Graceful shutdown
process.on("unhandledRejection", (err) => {
  logger.error("Unhandled Rejection:", err);
  process.exit(1);
});

export { io };
