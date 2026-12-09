import { z } from "zod";
import { USER_ROLES } from "../models/constants.js";
import { updateUserRole } from "../services/adminService.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

export const updateUserRoleSchema = {
  params: z.object({
    id: z.string().regex(OBJECT_ID_REGEX, "Invalid user ID"),
  }),
  body: z.object({
    role: z.enum(USER_ROLES),
  }),
};

export function createAdminController() {
  return {
    updateUserRole: asyncHandler(async (req, res) => {
      const updatedUser = await updateUserRole({
        actorId: req.user._id,
        targetUserId: req.params.id,
        role: req.body.role,
      });
      res.status(200).json({ data: updatedUser });
    }),
  };
}
