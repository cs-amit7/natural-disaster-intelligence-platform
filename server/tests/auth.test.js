import cookieParser from "cookie-parser";
import express from "express";
import jwt from "jsonwebtoken";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { connectDb, disconnectDb } from "../src/config/db.js";
import { loadConfig } from "../src/config/env.js";
import {
  canAccessOwnedResource,
  createAuthenticate,
  requireOwnerOrRole,
  requireRole,
} from "../src/middleware/auth.js";
import { createErrorHandler } from "../src/middleware/errorHandler.js";
import { AuditLog, User } from "../src/models/index.js";
import { createLogger } from "../src/utils/logger.js";

const silentLogger = createLogger({ nodeEnv: "test", level: "silent" });

function buildTestConfig(overrides = {}) {
  return loadConfig({
    NODE_ENV: "test",
    PORT: "5000",
    CLIENT_ORIGIN: "http://localhost:5173",
    MONGODB_URI: "mongodb://localhost:27017/ndip-auth-test",
    JWT_ACCESS_SECRET: "test-access-secret-key-32-chars-min",
    JWT_REFRESH_SECRET: "test-refresh-secret-key-32-chars-min",
    COOKIE_SAMESITE: "lax",
    COOKIE_DOMAIN: "localhost",
    ...overrides,
  });
}

function getSetCookies(res) {
  const header = res.headers["set-cookie"];
  if (!header) {
    return [];
  }
  return Array.isArray(header) ? header : [header];
}

function findCookie(setCookies, name) {
  return setCookies.find((c) => c.startsWith(`${name}=`));
}

function extractCookieValue(setCookies, name) {
  const raw = findCookie(setCookies, name);
  if (!raw) {
    return undefined;
  }
  return raw.split(";")[0].slice(name.length + 1);
}

function assertNoSensitiveFields(obj) {
  const serialized = JSON.stringify(obj);
  expect(serialized).not.toContain("passwordHash");
  expect(serialized).not.toContain("refreshTokenHash");
}

describe("Authentication, cookies, roles, and admin role management", () => {
  let mongoServer;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await connectDb(mongoServer.getUri(), { logger: silentLogger });
    await Promise.all([User.init(), AuditLog.init()]);
  }, 60_000);

  afterAll(async () => {
    await disconnectDb({ logger: silentLogger });
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    const collections = Object.values(mongoose.connection.collections);
    await Promise.all(collections.map((c) => c.deleteMany({})));
  });

  it("TC-A01: registers a citizen with lowercased email, ignores client role, and never returns passwordHash", async () => {
    const app = createApp({ config: buildTestConfig(), logger: silentLogger });

    const res = await request(app).post("/api/auth/register").send({
      name: "Asha Citizen",
      email: "  Asha.Citizen@Example.COM ",
      password: "Password123!",
      role: "admin",
    });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      id: expect.any(String),
      name: "Asha Citizen",
      email: "asha.citizen@example.com",
      role: "citizen",
    });
    assertNoSensitiveFields(res.body);

    const dbUser = await User.findById(res.body.data.id);
    expect(dbUser.role).toBe("citizen");
    expect(dbUser.passwordHash).not.toBe("Password123!");
  });

  it("TC-A02: rejects duplicate email with 409 CONFLICT and validates password min length", async () => {
    const app = createApp({ config: buildTestConfig(), logger: silentLogger });

    await request(app).post("/api/auth/register").send({
      name: "First User",
      email: "dup@example.com",
      password: "Password123!",
    });

    const dupRes = await request(app).post("/api/auth/register").send({
      name: "Second User",
      email: "DUP@Example.com",
      password: "Password123!",
    });

    expect(dupRes.status).toBe(409);
    expect(dupRes.body).toEqual({
      error: {
        code: "CONFLICT",
        message: expect.any(String),
        details: [],
      },
    });

    const shortPwRes = await request(app).post("/api/auth/register").send({
      name: "Short Pw",
      email: "short@example.com",
      password: "short",
    });

    expect(shortPwRes.status).toBe(400);
    expect(shortPwRes.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("TC-A03: login returns generic 401 message and no cookies for unknown email or wrong password", async () => {
    const app = createApp({ config: buildTestConfig(), logger: silentLogger });

    await request(app).post("/api/auth/register").send({
      name: "Asha",
      email: "asha@example.com",
      password: "Password123!",
    });

    const unknownRes = await request(app).post("/api/auth/login").send({
      email: "nobody@example.com",
      password: "Password123!",
    });

    expect(unknownRes.status).toBe(401);
    expect(unknownRes.headers["set-cookie"]).toBeUndefined();
    expect(unknownRes.body).toEqual({
      error: {
        code: "UNAUTHENTICATED",
        message: "Invalid email or password",
        details: [],
      },
    });

    const wrongPwRes = await request(app).post("/api/auth/login").send({
      email: "asha@example.com",
      password: "WrongPassword!",
    });

    expect(wrongPwRes.status).toBe(401);
    expect(wrongPwRes.headers["set-cookie"]).toBeUndefined();
    expect(wrongPwRes.body).toEqual(unknownRes.body);
  });

  it("sets httpOnly cookies (Secure only in production) and serves GET /api/auth/me without passwordHash", async () => {
    const devApp = createApp({
      config: buildTestConfig({ COOKIE_SAMESITE: "strict" }),
      logger: silentLogger,
    });

    await request(devApp).post("/api/auth/register").send({
      name: "Asha",
      email: "asha@example.com",
      password: "Password123!",
    });

    const loginRes = await request(devApp).post("/api/auth/login").send({
      email: "asha@example.com",
      password: "Password123!",
    });

    expect(loginRes.status).toBe(200);
    assertNoSensitiveFields(loginRes.body);

    const cookies = getSetCookies(loginRes);
    const accessCookie = findCookie(cookies, "access_token");
    const refreshCookie = findCookie(cookies, "refresh_token");

    expect(accessCookie).toBeDefined();
    expect(refreshCookie).toBeDefined();
    expect(accessCookie).toContain("HttpOnly");
    expect(accessCookie).toContain("SameSite=Strict");
    expect(accessCookie).not.toContain("Secure");
    expect(refreshCookie).toContain("HttpOnly");
    expect(refreshCookie).toContain("SameSite=Strict");
    expect(refreshCookie).not.toContain("Secure");

    const accessValue = extractCookieValue(cookies, "access_token");
    const meRes = await request(devApp)
      .get("/api/auth/me")
      .set("Cookie", `access_token=${accessValue}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data).toMatchObject({
      email: "asha@example.com",
      role: "citizen",
    });
    assertNoSensitiveFields(meRes.body);

    const unauthRes = await request(devApp).get("/api/auth/me");
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.body.error.code).toBe("UNAUTHENTICATED");

    const prodApp = createApp({
      config: buildTestConfig({
        NODE_ENV: "production",
        COOKIE_SAMESITE: "none",
      }),
      logger: silentLogger,
    });
    const prodLoginRes = await request(prodApp).post("/api/auth/login").send({
      email: "asha@example.com",
      password: "Password123!",
    });
    expect(prodLoginRes.status).toBe(200);
    const prodCookies = getSetCookies(prodLoginRes);
    expect(findCookie(prodCookies, "access_token")).toContain("Secure");
    expect(findCookie(prodCookies, "access_token")).toContain("SameSite=None");
  });

  it("TC-A04: requireRole blocks citizen with 403 and allows authority/admin", async () => {
    const config = buildTestConfig();
    const app = createApp({ config, logger: silentLogger });
    const authenticate = createAuthenticate(config);

    const roleApp = express();
    roleApp.use(cookieParser());
    roleApp.get(
      "/api/test-authority",
      authenticate,
      requireRole("authority", "admin"),
      (req, res) => {
        res.status(200).json({ data: { role: req.user.role } });
      }
    );
    roleApp.use(createErrorHandler({ nodeEnv: "test", log: silentLogger }));

    const citizenRes = await request(app).post("/api/auth/register").send({
      name: "Citizen",
      email: "citizen@example.com",
      password: "Password123!",
    });
    const citizenLogin = await request(app).post("/api/auth/login").send({
      email: "citizen@example.com",
      password: "Password123!",
    });
    const citizenToken = extractCookieValue(
      getSetCookies(citizenLogin),
      "access_token"
    );

    const forbiddenRes = await request(roleApp)
      .get("/api/test-authority")
      .set("Cookie", `access_token=${citizenToken}`);
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.error.code).toBe("FORBIDDEN");

    await User.findByIdAndUpdate(citizenRes.body.data.id, {
      $set: { role: "authority" },
    });
    const authorityLogin = await request(app).post("/api/auth/login").send({
      email: "citizen@example.com",
      password: "Password123!",
    });
    const authorityToken = extractCookieValue(
      getSetCookies(authorityLogin),
      "access_token"
    );

    const okRes = await request(roleApp)
      .get("/api/test-authority")
      .set("Cookie", `access_token=${authorityToken}`);
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.role).toBe("authority");
  });

  it("TC-A05: rotates tokens on refresh when access token is expired and rejects reused old refresh tokens", async () => {
    const config = buildTestConfig();
    const app = createApp({ config, logger: silentLogger });

    const regRes = await request(app).post("/api/auth/register").send({
      name: "Refresh User",
      email: "refresh@example.com",
      password: "Password123!",
    });

    const loginRes = await request(app).post("/api/auth/login").send({
      email: "refresh@example.com",
      password: "Password123!",
    });
    const initialCookies = getSetCookies(loginRes);
    const oldRefresh = extractCookieValue(initialCookies, "refresh_token");

    const expiredAccess = jwt.sign(
      { sub: regRes.body.data.id, role: "citizen", type: "access" },
      config.jwtAccessSecret,
      { expiresIn: -10 }
    );

    const expiredMeRes = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `access_token=${expiredAccess}`);
    expect(expiredMeRes.status).toBe(401);

    const refreshRes = await request(app)
      .post("/api/auth/refresh")
      .set(
        "Cookie",
        `access_token=${expiredAccess}; refresh_token=${oldRefresh}`
      );

    expect(refreshRes.status).toBe(200);
    assertNoSensitiveFields(refreshRes.body);
    const rotatedCookies = getSetCookies(refreshRes);
    const newAccess = extractCookieValue(rotatedCookies, "access_token");
    const newRefresh = extractCookieValue(rotatedCookies, "refresh_token");

    expect(newAccess).toBeDefined();
    expect(newRefresh).toBeDefined();
    expect(newRefresh).not.toBe(oldRefresh);

    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `access_token=${newAccess}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.email).toBe("refresh@example.com");

    // Reusing the old refresh token must be rejected and invalidate the session
    const reuseRes = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", `refresh_token=${oldRefresh}`);
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.error.code).toBe("UNAUTHENTICATED");

    const postReuseRes = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", `refresh_token=${newRefresh}`);
    expect(postReuseRes.status).toBe(401);
  });

  it("logout clears cookies, revokes refresh token in DB, and prevents refresh", async () => {
    const app = createApp({ config: buildTestConfig(), logger: silentLogger });

    const regRes = await request(app).post("/api/auth/register").send({
      name: "Logout User",
      email: "logout@example.com",
      password: "Password123!",
    });

    const loginRes = await request(app).post("/api/auth/login").send({
      email: "logout@example.com",
      password: "Password123!",
    });
    const cookies = getSetCookies(loginRes);
    const access = extractCookieValue(cookies, "access_token");
    const refresh = extractCookieValue(cookies, "refresh_token");

    const logoutRes = await request(app)
      .post("/api/auth/logout")
      .set("Cookie", `access_token=${access}; refresh_token=${refresh}`);

    expect(logoutRes.status).toBe(200);
    const clearedCookies = getSetCookies(logoutRes);
    expect(findCookie(clearedCookies, "access_token")).toContain(
      "access_token=;"
    );
    expect(findCookie(clearedCookies, "refresh_token")).toContain(
      "refresh_token=;"
    );

    const dbUser = await User.findById(regRes.body.data.id).select(
      "+refreshTokenHash"
    );
    expect(dbUser.refreshTokenHash).toBeNull();

    const refreshAfterLogout = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", `refresh_token=${refresh}`);
    expect(refreshAfterLogout.status).toBe(401);
  });

  it("TC-A06 & TC-A07: admin updates user role with AuditLog entry; non-admin gets 403", async () => {
    const app = createApp({ config: buildTestConfig(), logger: silentLogger });

    const targetRes = await request(app).post("/api/auth/register").send({
      name: "Target Citizen",
      email: "target@example.com",
      password: "Password123!",
    });
    const adminReg = await request(app).post("/api/auth/register").send({
      name: "Admin User",
      email: "admin@example.com",
      password: "Password123!",
    });
    await User.findByIdAndUpdate(adminReg.body.data.id, {
      $set: { role: "admin" },
    });

    const citizenLogin = await request(app).post("/api/auth/login").send({
      email: "target@example.com",
      password: "Password123!",
    });
    const citizenToken = extractCookieValue(
      getSetCookies(citizenLogin),
      "access_token"
    );

    const nonAdminRes = await request(app)
      .patch(`/api/admin/users/${targetRes.body.data.id}/role`)
      .set("Cookie", `access_token=${citizenToken}`)
      .send({ role: "authority" });
    expect(nonAdminRes.status).toBe(403);
    expect(nonAdminRes.body.error.code).toBe("FORBIDDEN");

    const adminLogin = await request(app).post("/api/auth/login").send({
      email: "admin@example.com",
      password: "Password123!",
    });
    const adminToken = extractCookieValue(
      getSetCookies(adminLogin),
      "access_token"
    );

    const updateRes = await request(app)
      .patch(`/api/admin/users/${targetRes.body.data.id}/role`)
      .set("Cookie", `access_token=${adminToken}`)
      .send({ role: "authority" });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data).toMatchObject({
      id: targetRes.body.data.id,
      role: "authority",
    });
    assertNoSensitiveFields(updateRes.body);

    const logs = await AuditLog.find({
      target: `user:${targetRes.body.data.id}`,
    });
    expect(logs).toHaveLength(1);
    expect(String(logs[0].actorId)).toBe(adminReg.body.data.id);
    expect(logs[0].action).toBe("USER_ROLE_UPDATED");
    expect(logs[0].meta).toEqual({
      previousRole: "citizen",
      newRole: "authority",
    });
  });

  it("blocks Mongo operator injection payloads with VALIDATION_ERROR", async () => {
    const app = createApp({ config: buildTestConfig(), logger: silentLogger });

    const loginInjection = await request(app)
      .post("/api/auth/login")
      .send({
        email: { $gt: "" },
        password: "Password123!",
      });

    expect(loginInjection.status).toBe(400);
    expect(loginInjection.body.error.code).toBe("VALIDATION_ERROR");

    const registerInjection = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Inject",
        email: "inject@example.com",
        password: "Password123!",
        "profile.role": "admin",
      });

    expect(registerInjection.status).toBe(400);
    expect(registerInjection.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("enforces strict 10/min rate limit on all /api/auth routes", async () => {
    const app = createApp({ config: buildTestConfig(), logger: silentLogger });

    for (let i = 0; i < 10; i += 1) {
      const res = await request(app).post("/api/auth/login").send({
        email: "nobody@example.com",
        password: "Password123!",
      });
      expect(res.status).toBe(401);
    }

    const limitedRes = await request(app).post("/api/auth/login").send({
      email: "nobody@example.com",
      password: "Password123!",
    });
    expect(limitedRes.status).toBe(429);
    expect(limitedRes.body.error.code).toBe("RATE_LIMITED");
  });

  it("ownership helper allows owner or authority+ and blocks other citizens with 403", async () => {
    const owner = { _id: "user-1", role: "citizen" };
    const otherCitizen = { _id: "user-2", role: "citizen" };
    const authority = { _id: "user-3", role: "authority" };
    const admin = { _id: "user-4", role: "admin" };

    expect(canAccessOwnedResource(owner, "user-1")).toBe(true);
    expect(canAccessOwnedResource(otherCitizen, "user-1")).toBe(false);
    expect(canAccessOwnedResource(authority, "user-1")).toBe(true);
    expect(canAccessOwnedResource(admin, "user-1")).toBe(true);
    expect(canAccessOwnedResource(null, "user-1")).toBe(false);

    const miniApp = express();
    miniApp.get(
      "/owned/:ownerId",
      (req, _res, next) => {
        const role = req.headers["x-role"];
        const id = req.headers["x-user-id"];
        if (role && id) {
          req.user = { _id: id, role };
        }
        next();
      },
      requireOwnerOrRole((req) => req.params.ownerId),
      (_req, res) => {
        res.status(200).json({ ok: true });
      }
    );
    miniApp.use(createErrorHandler({ nodeEnv: "test", log: silentLogger }));

    const ownerRes = await request(miniApp)
      .get("/owned/user-1")
      .set("x-user-id", "user-1")
      .set("x-role", "citizen");
    expect(ownerRes.status).toBe(200);

    const authorityRes = await request(miniApp)
      .get("/owned/user-1")
      .set("x-user-id", "user-3")
      .set("x-role", "authority");
    expect(authorityRes.status).toBe(200);

    const otherRes = await request(miniApp)
      .get("/owned/user-1")
      .set("x-user-id", "user-2")
      .set("x-role", "citizen");
    expect(otherRes.status).toBe(403);
    expect(otherRes.body.error.code).toBe("FORBIDDEN");
  });
});
