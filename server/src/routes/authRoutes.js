import { Router } from "express";
import {
  createAuthController,
  loginSchema,
  registerSchema,
} from "../controllers/authController.js";
import { createAuthenticate } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

export function createAuthRouter({ config, limiter }) {
  const router = Router();
  const controller = createAuthController(config);
  const authenticate = createAuthenticate(config);

  if (limiter) {
    router.use(limiter);
  }

  router.post("/register", validate(registerSchema), controller.register);
  router.post("/login", validate(loginSchema), controller.login);
  router.post("/logout", authenticate, controller.logout);
  router.post("/refresh", controller.refresh);
  router.get("/me", authenticate, controller.me);

  return router;
}
