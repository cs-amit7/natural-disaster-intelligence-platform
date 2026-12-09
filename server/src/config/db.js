import mongoose from "mongoose";
import { logger as defaultLogger } from "../utils/logger.js";

function sanitizeDbError(err) {
  const message = err?.message ?? "Unknown MongoDB connection error";
  return message.replace(/mongodb(\+srv)?:\/\/\S+/gi, "[REDACTED_URI]");
}

export async function connectDb(uri, { logger = defaultLogger } = {}) {
  if (!uri || typeof uri !== "string" || uri.trim() === "") {
    throw new Error("MongoDB connection failed: MONGODB_URI is required");
  }

  try {
    await mongoose.connect(uri);
    logger.info("Connected to MongoDB");
    return mongoose.connection;
  } catch (err) {
    const safeMessage = sanitizeDbError(err);
    logger.error({ error: safeMessage }, "MongoDB connection failed");
    throw new Error(`MongoDB connection failed: ${safeMessage}`);
  }
}

export async function disconnectDb({ logger = defaultLogger } = {}) {
  if (mongoose.connection.readyState === 0) {
    return;
  }

  await mongoose.disconnect();
  logger.info("Disconnected from MongoDB");
}
