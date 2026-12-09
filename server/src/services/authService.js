import bcrypt from "bcryptjs";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import {
  compareTokenHash,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "./tokenService.js";

const BCRYPT_ROUNDS = 10;
const DUMMY_PASSWORD_HASH = bcrypt.hashSync(
  "ndip-dummy-timing-guard",
  BCRYPT_ROUNDS
);

export function sanitizeUser(user) {
  const sanitized = {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    regionIds: Array.isArray(user.regionIds) ? user.regionIds : [],
    createdAt: user.createdAt,
  };

  if (user.phone !== undefined) {
    sanitized.phone = user.phone;
  }

  return sanitized;
}

export async function registerUser({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail }).select("_id");
  if (existing) {
    throw new AppError(409, "CONFLICT", "Email is already registered");
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  try {
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: "citizen",
    });
    return sanitizeUser(user);
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppError(409, "CONFLICT", "Email is already registered");
    }
    throw err;
  }
}

export async function loginUser({ email, password }, config) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });

  if (!user) {
    await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
    throw new AppError(401, "UNAUTHENTICATED", "Invalid email or password");
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError(401, "UNAUTHENTICATED", "Invalid email or password");
  }

  const accessToken = signAccessToken(user, config);
  const refreshToken = signRefreshToken(user, config);

  user.refreshTokenHash = hashToken(refreshToken);
  await user.save();

  return {
    user: sanitizeUser(user),
    accessToken,
    refreshToken,
  };
}

export async function refreshUserTokens(refreshToken, config) {
  if (!refreshToken || typeof refreshToken !== "string") {
    throw new AppError(401, "UNAUTHENTICATED", "Refresh token required");
  }

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken, config);
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    throw new AppError(
      401,
      "UNAUTHENTICATED",
      "Invalid or expired refresh token"
    );
  }

  const user = await User.findById(payload.sub).select("+refreshTokenHash");
  if (!user || !compareTokenHash(refreshToken, user.refreshTokenHash)) {
    if (user && user.refreshTokenHash) {
      user.refreshTokenHash = null;
      await user.save();
    }
    throw new AppError(
      401,
      "UNAUTHENTICATED",
      "Invalid or expired refresh token"
    );
  }

  const accessToken = signAccessToken(user, config);
  const nextRefreshToken = signRefreshToken(user, config);

  user.refreshTokenHash = hashToken(nextRefreshToken);
  await user.save();

  return {
    user: sanitizeUser(user),
    accessToken,
    refreshToken: nextRefreshToken,
  };
}

export async function logoutUser(userId) {
  await User.findByIdAndUpdate(userId, { $set: { refreshTokenHash: null } });
}
