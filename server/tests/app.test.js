import { Writable } from "node:stream";
import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import { createErrorHandler } from "../src/middleware/errorHandler.js";
import { authLimiter } from "../src/middleware/rateLimiter.js";
import { validate } from "../src/middleware/validate.js";
import { AppError } from "../src/utils/AppError.js";
import { asyncHandler } from "../src/utils/asyncHandler.js";
import { createLogger } from "../src/utils/logger.js";

function buildTestConfig(overrides = {}) {
  return loadConfig({
    NODE_ENV: "test",
    PORT: "5000",
    CLIENT_ORIGIN: "http://localhost:5173,https://app.ndip.test",
    MONGODB_URI: "mongodb://localhost:27017/ndip-test",
    ...overrides,
  });
}

describe("Server foundation", () => {
  it("GET /api/health returns 200 with status, uptime, version and helmet headers", async () => {
    const app = createApp({ config: buildTestConfig() });
    const res = await request(app).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "ok",
      uptime: expect.any(Number),
      version: expect.any(String),
    });
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("unknown route returns 404 in standard NOT_FOUND error shape", async () => {
    const app = createApp({ config: buildTestConfig() });
    const res = await request(app).get("/api/unknown-route");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: {
        code: "NOT_FOUND",
        message: "Route GET /api/unknown-route not found",
        details: [],
      },
    });
  });

  it("CORS allows listed origins with credentials and blocks unlisted origins", async () => {
    const app = createApp({ config: buildTestConfig() });

    const allowedRes = await request(app)
      .get("/api/health")
      .set("Origin", "https://app.ndip.test");

    expect(allowedRes.status).toBe(200);
    expect(allowedRes.headers["access-control-allow-origin"]).toBe(
      "https://app.ndip.test"
    );
    expect(allowedRes.headers["access-control-allow-credentials"]).toBe("true");

    const blockedRes = await request(app)
      .get("/api/health")
      .set("Origin", "https://evil.example.com");

    expect(blockedRes.status).toBe(403);
    expect(blockedRes.headers["access-control-allow-origin"]).toBeUndefined();
    expect(blockedRes.body).toEqual({
      error: {
        code: "FORBIDDEN",
        message: "Origin not allowed by CORS",
        details: [],
      },
    });
  });

  it("global rate limiter returns 429 RATE_LIMITED after 100 requests per minute", async () => {
    const app = createApp({ config: buildTestConfig() });

    for (let i = 0; i < 100; i += 1) {
      const res = await request(app).get("/api/health");
      expect(res.status).toBe(200);
    }

    const limitedRes = await request(app).get("/api/health");
    expect(limitedRes.status).toBe(429);
    expect(limitedRes.body).toEqual({
      error: {
        code: "RATE_LIMITED",
        message: "Too many requests, please try again later",
        details: [],
      },
    });
  });

  it("exported authLimiter returns 429 RATE_LIMITED after 10 requests per minute", async () => {
    const miniApp = express();
    miniApp.post("/auth-test", authLimiter, (_req, res) => {
      res.status(200).json({ ok: true });
    });

    for (let i = 0; i < 10; i += 1) {
      const res = await request(miniApp).post("/auth-test");
      expect(res.status).toBe(200);
    }

    const limitedRes = await request(miniApp).post("/auth-test");
    expect(limitedRes.status).toBe(429);
    expect(limitedRes.body).toEqual({
      error: {
        code: "RATE_LIMITED",
        message: "Too many authentication attempts, please try again later",
        details: [],
      },
    });
  });

  it("validate middleware returns 400 VALIDATION_ERROR with details on invalid input", async () => {
    const miniApp = express();
    miniApp.use(express.json());

    const schema = {
      body: z.object({
        email: z.string().email(),
        age: z.number().int().min(18),
      }),
      query: z.object({
        page: z.coerce.number().int().min(1).default(1),
      }),
    };

    miniApp.post("/validate-test", validate(schema), (req, res) => {
      res.status(200).json({ body: req.body, query: req.query });
    });
    miniApp.use(createErrorHandler({ nodeEnv: "test" }));

    const badRes = await request(miniApp)
      .post("/validate-test?page=0")
      .send({ email: "invalid", age: 12 });

    expect(badRes.status).toBe(400);
    expect(badRes.body.error.code).toBe("VALIDATION_ERROR");
    expect(badRes.body.error.message).toBe("Validation failed");
    expect(badRes.body.error.details.length).toBe(3);
    expect(badRes.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ location: "query", field: "page" }),
        expect.objectContaining({ location: "body", field: "email" }),
        expect.objectContaining({ location: "body", field: "age" }),
      ])
    );

    const goodRes = await request(miniApp)
      .post("/validate-test")
      .send({ email: "user@example.com", age: 25 });

    expect(goodRes.status).toBe(200);
    expect(goodRes.body).toEqual({
      body: { email: "user@example.com", age: 25 },
      query: { page: 1 },
    });
  });

  it("central error handler hides stack traces and internal messages in production", async () => {
    const prodApp = express();
    const silentLogger = createLogger({ nodeEnv: "test", level: "silent" });

    prodApp.get(
      "/boom",
      asyncHandler(async () => {
        throw new Error("Sensitive database connection string leaked");
      })
    );
    prodApp.get(
      "/app-err",
      asyncHandler(async () => {
        throw new AppError(409, "CONFLICT", "Duplicate resource", [
          { field: "email" },
        ]);
      })
    );
    prodApp.use(
      createErrorHandler({ nodeEnv: "production", log: silentLogger })
    );

    const boomRes = await request(prodApp).get("/boom");
    expect(boomRes.status).toBe(500);
    expect(boomRes.body).toEqual({
      error: {
        code: "INTERNAL",
        message: "Internal server error",
        details: [],
      },
    });
    expect(boomRes.body.error.stack).toBeUndefined();

    const appErrRes = await request(prodApp).get("/app-err");
    expect(appErrRes.status).toBe(409);
    expect(appErrRes.body).toEqual({
      error: {
        code: "CONFLICT",
        message: "Duplicate resource",
        details: [{ field: "email" }],
      },
    });
  });

  it("logger redacts sensitive fields such as passwords, tokens, and cookies", () => {
    const chunks = [];
    const destination = new Writable({
      write(chunk, _encoding, callback) {
        chunks.push(chunk.toString("utf8"));
        callback();
      },
    });

    const log = createLogger({
      nodeEnv: "production",
      level: "info",
      destination,
    });

    log.info(
      {
        password: "secret-password",
        token: "jwt-token",
        cookie: "access_token=abc",
        authorization: "Bearer xyz",
        nested: {
          accessToken: "nested-access",
          refreshToken: "nested-refresh",
        },
        safeField: "visible",
      },
      "audit test"
    );

    const parsed = JSON.parse(chunks.join(""));
    expect(parsed.password).toBe("[REDACTED]");
    expect(parsed.token).toBe("[REDACTED]");
    expect(parsed.cookie).toBe("[REDACTED]");
    expect(parsed.authorization).toBe("[REDACTED]");
    expect(parsed.nested.accessToken).toBe("[REDACTED]");
    expect(parsed.nested.refreshToken).toBe("[REDACTED]");
    expect(parsed.safeField).toBe("visible");
  });

  it("sets trust proxy from TRUST_PROXY_HOPS only in production and keys rate limiting accordingly", async () => {
    const devApp = createApp({
      config: buildTestConfig({
        NODE_ENV: "development",
        TRUST_PROXY_HOPS: "2",
      }),
      logger: createLogger({ nodeEnv: "test", level: "silent" }),
    });
    expect(devApp.get("trust proxy")).toBe(false);

    const defaultProdApp = createApp({
      config: buildTestConfig({ NODE_ENV: "production" }),
      logger: createLogger({ nodeEnv: "test", level: "silent" }),
    });
    expect(defaultProdApp.get("trust proxy")).toBe(1);

    const twoHopProdApp = createApp({
      config: buildTestConfig({
        NODE_ENV: "production",
        TRUST_PROXY_HOPS: "2",
      }),
      logger: createLogger({ nodeEnv: "test", level: "silent" }),
      rateLimitMax: 2,
    });
    expect(twoHopProdApp.get("trust proxy")).toBe(2);

    // With 2 trusted hops and 2 forwarded entries, the leftmost IP is the client IP
    const ip1First = await request(twoHopProdApp)
      .get("/api/health")
      .set("X-Forwarded-For", "198.51.100.1, 203.0.113.10");
    const ip1Second = await request(twoHopProdApp)
      .get("/api/health")
      .set("X-Forwarded-For", "198.51.100.1, 203.0.113.99");
    const ip1Third = await request(twoHopProdApp)
      .get("/api/health")
      .set("X-Forwarded-For", "198.51.100.1, 203.0.113.10");
    const ip2First = await request(twoHopProdApp)
      .get("/api/health")
      .set("X-Forwarded-For", "198.51.100.2, 203.0.113.10");

    expect(ip1First.status).toBe(200);
    expect(ip1Second.status).toBe(200);
    expect(ip1Third.status).toBe(429);
    expect(ip1Third.body.error.code).toBe("RATE_LIMITED");
    expect(ip2First.status).toBe(200);
  });
});
