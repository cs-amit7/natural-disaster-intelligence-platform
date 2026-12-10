import { apiFetch } from "./client.js";

export async function getMe() {
  const result = await apiFetch("/auth/me");
  return result?.data ?? null;
}

export async function loginUser({ email, password }) {
  const result = await apiFetch("/auth/login", {
    method: "POST",
    body: { email, password },
  });
  return result?.data ?? null;
}

export async function registerUser({ name, email, password }) {
  const result = await apiFetch("/auth/register", {
    method: "POST",
    body: { name, email, password },
  });
  return result?.data ?? null;
}

export async function logoutUser() {
  const result = await apiFetch("/auth/logout", {
    method: "POST",
  });
  return result?.data ?? null;
}
