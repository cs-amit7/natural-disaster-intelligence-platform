import { Router } from "express";
import {
  createAdminController,
  updateUserRoleSchema,
} from "../controllers/adminController.js";
import { createAuthenticate, requireRole } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

export function createAdminRouter({ config }) {
  const router = Router();
  const controller = createAdminController();
  const authenticate = createAuthenticate(config);

  router.use(authenticate, requireRole("admin"));
  router.patch(
    "/users/:id/role",
    validate(updateUserRoleSchema),
    controller.updateUserRole
  );

  return router;
}
