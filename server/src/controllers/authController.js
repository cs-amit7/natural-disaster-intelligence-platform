import { z } from "zod";
import {
  loginUser,
  logoutUser,
  refreshUserTokens,
  registerUser,
  sanitizeUser,
} from "../services/authService.js";
import {
  clearAuthCookies,
  REFRESH_TOKEN_COOKIE,
  setAuthCookies,
} from "../services/tokenService.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const registerSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email: z.string().trim().toLowerCase().email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password must be at most 128 characters"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Invalid email address"),
  password: z.string().min(1, "Password is required").max(128),
});

export function createAuthController(config) {
  return {
    register: asyncHandler(async (req, res) => {
      const user = await registerUser(req.body);
      res.status(201).json({ data: user });
    }),

    login: asyncHandler(async (req, res) => {
      const { user, accessToken, refreshToken } = await loginUser(
        req.body,
        config
      );
      setAuthCookies(res, config, { accessToken, refreshToken });
      res.status(200).json({ data: user });
    }),

    logout: asyncHandler(async (req, res) => {
      await logoutUser(req.user._id);
      clearAuthCookies(res, config);
      res.status(200).json({ data: { loggedOut: true } });
    }),

    refresh: asyncHandler(async (req, res) => {
      const incomingRefresh = req.cookies?.[REFRESH_TOKEN_COOKIE];
      try {
        const { user, accessToken, refreshToken } = await refreshUserTokens(
          incomingRefresh,
          config
        );
        setAuthCookies(res, config, { accessToken, refreshToken });
        res.status(200).json({ data: user });
      } catch (err) {
        clearAuthCookies(res, config);
        throw err;
      }
    }),

    me: asyncHandler(async (req, res) => {
      res.status(200).json({ data: sanitizeUser(req.user) });
    }),
  };
}
