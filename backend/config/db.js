import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config({ path: "C:\\code2025\\DEC_TXTEARN\\backend\\.env" });
import { logger } from "../utils/logger.js";

const connectDB = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not defined in environment variables");
  }

  const opts = {
    dbName: process.env.MONGODB_DB_NAME || "txt_earn",
    autoIndex: process.env.NODE_ENV !== "production",
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
  };

  await mongoose.connect(uri, opts);

  mongoose.connection.on("error", (err) => {
    logger.error("MongoDB connection error:", err);
  });

  mongoose.connection.on("disconnected", () => {
    logger.warn("MongoDB disconnected");
  });

  logger.info(`MongoDB connected: ${mongoose.connection.host} (db: ${mongoose.connection.name})`);
};

export default connectDB;
