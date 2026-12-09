import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";
import { AppError } from "../utils/AppError.js";

export const ACCESS_TOKEN_COOKIE = "access_token";
export const REFRESH_TOKEN_COOKIE = "refresh_token";

export const ACCESS_TOKEN_TTL = "15m";
export const REFRESH_TOKEN_TTL = "7d";
export const ACCESS_TOKEN_MAX_AGE_MS = 15 * 60 * 1000;
export const REFRESH_TOKEN_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function requireSecret(secret, envName) {
  if (!secret) {
    throw new AppError(
      500,
      "INTERNAL",
      `Server configuration missing ${envName}`
    );
  }
  return secret;
}

export function signAccessToken(user, config) {
  const secret = requireSecret(config.jwtAccessSecret, "JWT_ACCESS_SECRET");
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      type: "access",
    },
    secret,
    { expiresIn: ACCESS_TOKEN_TTL }
  );
}

export function signRefreshToken(user, config) {
  const secret = requireSecret(config.jwtRefreshSecret, "JWT_REFRESH_SECRET");
  return jwt.sign(
    {
      sub: String(user._id),
      jti: randomUUID(),
      type: "refresh",
    },
    secret,
    { expiresIn: REFRESH_TOKEN_TTL }
  );
}

export function verifyAccessToken(token, config) {
  const secret = requireSecret(config.jwtAccessSecret, "JWT_ACCESS_SECRET");
  const payload = jwt.verify(token, secret);
  if (
    !payload ||
    payload.type !== "access" ||
    typeof payload.sub !== "string"
  ) {
    throw new Error("Invalid access token payload");
  }
  return payload;
}

export function verifyRefreshToken(token, config) {
  const secret = requireSecret(config.jwtRefreshSecret, "JWT_REFRESH_SECRET");
  const payload = jwt.verify(token, secret);
  if (
    !payload ||
    payload.type !== "refresh" ||
    typeof payload.sub !== "string"
  ) {
    throw new Error("Invalid refresh token payload");
  }
  return payload;
}

export function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

export function compareTokenHash(token, expectedHash) {
  if (!token || !expectedHash || typeof expectedHash !== "string") {
    return false;
  }
  const actualBuf = Buffer.from(hashToken(token), "utf8");
  const expectedBuf = Buffer.from(expectedHash, "utf8");
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return timingSafeEqual(actualBuf, expectedBuf);
}

export function buildCookieOptions(config, { path, maxAge }) {
  const options = {
    httpOnly: true,
    secure: config.nodeEnv === "production",
    sameSite: config.cookieSameSite ?? "lax",
    path,
  };

  if (typeof maxAge === "number") {
    options.maxAge = maxAge;
  }

  if (config.cookieDomain && config.cookieDomain !== "localhost") {
    options.domain = config.cookieDomain;
  }

  return options;
}

export function setAuthCookies(res, config, { accessToken, refreshToken }) {
  res.cookie(
    ACCESS_TOKEN_COOKIE,
    accessToken,
    buildCookieOptions(config, {
      path: "/",
      maxAge: ACCESS_TOKEN_MAX_AGE_MS,
    })
  );
  res.cookie(
    REFRESH_TOKEN_COOKIE,
    refreshToken,
    buildCookieOptions(config, {
      path: "/api/auth",
      maxAge: REFRESH_TOKEN_MAX_AGE_MS,
    })
  );
}

export function clearAuthCookies(res, config) {
  res.clearCookie(
    ACCESS_TOKEN_COOKIE,
    buildCookieOptions(config, { path: "/" })
  );
  res.clearCookie(
    REFRESH_TOKEN_COOKIE,
    buildCookieOptions(config, { path: "/api/auth" })
  );
}
