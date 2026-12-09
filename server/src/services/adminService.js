import { AuditLog } from "../models/AuditLog.js";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { sanitizeUser } from "./authService.js";

export async function updateUserRole({ actorId, targetUserId, role }) {
  const targetUser = await User.findById(targetUserId);
  if (!targetUser) {
    throw new AppError(404, "NOT_FOUND", "User not found");
  }

  const previousRole = targetUser.role;
  targetUser.role = role;
  await targetUser.save();

  await AuditLog.create({
    actorId,
    action: "USER_ROLE_UPDATED",
    target: `user:${targetUser._id}`,
    meta: {
      previousRole,
      newRole: role,
    },
  });

  return sanitizeUser(targetUser);
}
