import rateLimit from "express-rate-limit";

export function createRateLimiter({ windowMs = 60_000, limit, message }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: "RATE_LIMITED",
          message: message ?? "Too many requests, please try again later",
          details: [],
        },
      });
    },
  });
}

export const globalLimiter = createRateLimiter({
  windowMs: 60_000,
  limit: 100,
  message: "Too many requests, please try again later",
});

export function createAuthLimiter() {
  return createRateLimiter({
    windowMs: 60_000,
    limit: 10,
    message: "Too many authentication attempts, please try again later",
  });
}

export const authLimiter = createAuthLimiter();
