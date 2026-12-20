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
const httpServer = createServer(app);
const io = new IOServer(httpServer, {
  cors: {
    origin: process.env.CORS_ORIGIN || "http://localhost:5173",
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  },
});

const PORT = process.env.PORT || 5000;

// Attach io to request so controllers can emit socket events
app.set("io", io);

// --- Middleware ---
app.use(helmet());
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || "http://localhost:5173",
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  })
);
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true, limit: "10kb" }));
app.use(cookieParser());

// Global rate limiter
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300, // limit each IP to 300 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many requests, please try again later." },
});
app.use(globalLimiter);

// Strict rate limiter for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many authentication attempts, please try again later." },
});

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
app.use("/api/auth", authLimiter, apiRoutes.auth);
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
app.use("/api/wallets", apiRoutes.wallets);
app.use("/api/transactions", apiRoutes.transactions);
app.use("/api/payouts", apiRoutes.payouts);
app.use("/api/notifications", apiRoutes.notifications);
app.use("/api/reports", apiRoutes.reports);
app.use("/api/admin", apiRoutes.admin);

// Socket.io connection handling
io.on("connection", (socket) => {
  logger.info(`Socket connected: ${socket.id}`);

  socket.on("joinRoom", (roomId) => {
    socket.join(roomId);
    logger.debug(`Socket ${socket.id} joined room ${roomId}`);
  });

  socket.on("leaveRoom", (roomId) => {
    socket.leave(roomId);
  });

  socket.on("disconnect", () => {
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
