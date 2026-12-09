import { readFileSync } from "node:fs";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { loadConfig } from "./config/env.js";
import {
  createErrorHandler,
  notFoundHandler,
} from "./middleware/errorHandler.js";
import { createRateLimiter } from "./middleware/rateLimiter.js";
import { createRequestLogger } from "./middleware/requestLogger.js";
import { AppError } from "./utils/AppError.js";
import { createLogger } from "./utils/logger.js";

const pkg = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf-8")
);

export function createApp(options = {}) {
  const config = options.config ?? loadConfig();
  const logger =
    options.logger ??
    createLogger({ nodeEnv: config.nodeEnv, level: config.logLevel });

  const app = express();

  app.use(helmet());

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || config.clientOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new AppError(403, "FORBIDDEN", "Origin not allowed by CORS"));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: "1mb" }));
  app.use(createRequestLogger(logger));

  const limiter =
    options.rateLimiter ??
    createRateLimiter({
      windowMs: 60_000,
      limit: options.rateLimitMax ?? 100,
      message: "Too many requests, please try again later",
    });
  app.use(limiter);

  app.get("/api/health", (_req, res) => {
    res.status(200).json({
      status: "ok",
      uptime: Number(process.uptime().toFixed(3)),
      version: pkg.version,
    });
  });

  app.use(notFoundHandler);
  app.use(createErrorHandler({ nodeEnv: config.nodeEnv, log: logger }));

  return app;
}
