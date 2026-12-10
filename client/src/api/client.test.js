import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  apiFetch,
  setUnauthorizedHandler,
  subscribeColdStart,
} from "./client.js";

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("apiFetch", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setUnauthorizedHandler(null);
  });

  afterEach(() => {
    vi.useRealTimers();
    setUnauthorizedHandler(null);
  });

  it("parses the standard error shape into ApiError", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse(400, {
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid input",
          details: [{ path: ["email"], message: "Invalid email address" }],
        },
      })
    );

    await expect(
      apiFetch("/auth/login", { method: "POST", body: { email: "bad", password: "123" } })
    ).rejects.toMatchObject({
      name: "ApiError",
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Invalid input",
      details: [{ path: ["email"], message: "Invalid email address" }],
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/login",
      expect.objectContaining({
        method: "POST",
        credentials: "include",
      })
    );
  });

  it("tries POST /auth/refresh once on 401 and retries the original request", async () => {
    const unauthorizedSpy = vi.fn();
    setUnauthorizedHandler(unauthorizedSpy);

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        jsonResponse(401, {
          error: { code: "UNAUTHENTICATED", message: "Token expired", details: [] },
        })
      )
      .mockResolvedValueOnce(jsonResponse(200, { data: { id: "u1", role: "citizen" } }))
      .mockResolvedValueOnce(jsonResponse(200, { data: { ok: true } }));

    const result = await apiFetch("/reports/mine");

    expect(result).toEqual({ data: { ok: true } });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/auth/refresh",
      expect.objectContaining({
        method: "POST",
        credentials: "include",
      })
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      "/api/reports/mine",
      expect.objectContaining({
        method: "GET",
        credentials: "include",
      })
    );
    expect(unauthorizedSpy).not.toHaveBeenCalled();
  });

  it("calls unauthorized handler and throws ApiError if refresh fails", async () => {
    const unauthorizedSpy = vi.fn();
    setUnauthorizedHandler(unauthorizedSpy);

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        jsonResponse(401, {
          error: { code: "UNAUTHENTICATED", message: "Expired", details: [] },
        })
      )
      .mockResolvedValueOnce(
        jsonResponse(401, {
          error: { code: "UNAUTHENTICATED", message: "Refresh expired", details: [] },
        })
      );

    await expect(apiFetch("/reports/mine")).rejects.toBeInstanceOf(ApiError);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(unauthorizedSpy).toHaveBeenCalledTimes(1);
  });

  it("shows cold-start banner state after ~4s and retries network failures with backoff", async () => {
    vi.useFakeTimers();

    const states = [];
    const unsubscribe = subscribeColdStart((waking) => states.push(waking));

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(jsonResponse(200, { data: { status: "ok" } }));

    const promise = apiFetch("/health", {
      coldStartDelayMs: 4000,
      initialBackoffMs: 2500,
      maxBackoffMs: 5000,
      maxRetryDurationMs: 60000,
    });

    await vi.advanceTimersByTimeAsync(4000);
    expect(states).toContain(true);

    await vi.advanceTimersByTimeAsync(6000);
    const result = await promise;

    expect(result).toEqual({ data: { status: "ok" } });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(states[states.length - 1]).toBe(false);

    unsubscribe();
  });
});
