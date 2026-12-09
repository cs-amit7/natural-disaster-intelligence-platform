import { User } from "../models/User.js";
import {
  ACCESS_TOKEN_COOKIE,
  verifyAccessToken,
} from "../services/tokenService.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export function createAuthenticate(config) {
  return asyncHandler(async function authenticate(req, _res, next) {
    const token = req.cookies?.[ACCESS_TOKEN_COOKIE];
    if (!token || typeof token !== "string") {
      throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
    }

    let payload;
    try {
      payload = verifyAccessToken(token, config);
    } catch (err) {
      if (err instanceof AppError) {
        throw err;
      }
      throw new AppError(
        401,
        "UNAUTHENTICATED",
        "Invalid or expired access token"
      );
    }

    const user = await User.findById(payload.sub).select("-passwordHash");
    if (!user) {
      throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
    }

    req.user = user;
    next();
  });
}

export function requireRole(...roles) {
  return function roleGuard(req, _res, next) {
    if (!req.user) {
      return next(
        new AppError(401, "UNAUTHENTICATED", "Authentication required")
      );
    }

    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, "FORBIDDEN", "Insufficient permissions"));
    }

    return next();
  };
}

export function canAccessOwnedResource(
  user,
  ownerId,
  elevatedRoles = ["authority", "admin"]
) {
  if (!user) {
    return false;
  }

  if (elevatedRoles.includes(user.role)) {
    return true;
  }

  if (ownerId == null) {
    return false;
  }

  return String(user._id ?? user.id) === String(ownerId);
}

export function requireOwnerOrRole(
  getOwnerId,
  elevatedRoles = ["authority", "admin"]
) {
  return asyncHandler(async function ownerOrRoleGuard(req, _res, next) {
    if (!req.user) {
      throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
    }

    const ownerId = await getOwnerId(req);
    if (!canAccessOwnedResource(req.user, ownerId, elevatedRoles)) {
      throw new AppError(403, "FORBIDDEN", "Insufficient permissions");
    }

    next();
  });
}
