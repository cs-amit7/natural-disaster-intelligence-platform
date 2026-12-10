const DEFAULT_API_BASE_URL = "/api";
const DEFAULT_COLD_START_DELAY_MS = 4000;
const DEFAULT_MAX_RETRY_DURATION_MS = 60000;
const DEFAULT_INITIAL_BACKOFF_MS = 1000;
const DEFAULT_MAX_BACKOFF_MS = 10000;

const SKIP_REFRESH_PATHS = new Set(["/auth/refresh", "/auth/login", "/auth/register"]);

export class ApiError extends Error {
  constructor({ status, code = "INTERNAL", message = "Request failed", details = [] }) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = Array.isArray(details) ? details : [];
  }
}

let unauthorizedHandler = null;
let refreshPromise = null;
let activeColdStartCount = 0;
const coldStartListeners = new Set();

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function subscribeColdStart(listener) {
  coldStartListeners.add(listener);
  listener(activeColdStartCount > 0);
  return () => {
    coldStartListeners.delete(listener);
  };
}

function notifyColdStartListeners() {
  const isWaking = activeColdStartCount > 0;
  for (const listener of coldStartListeners) {
    listener(isWaking);
  }
}

export function getApiBaseUrl() {
  const configured = import.meta.env.VITE_API_BASE_URL;
  return (configured || DEFAULT_API_BASE_URL).replace(/\/+$/, "");
}

function normalizePath(path) {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${getApiBaseUrl()}${normalized}`;
}

function defaultCodeForStatus(status) {
  if (status === 400) return "VALIDATION_ERROR";
  if (status === 401) return "UNAUTHENTICATED";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "NOT_FOUND";
  if (status === 409) return "CONFLICT";
  if (status === 429) return "RATE_LIMITED";
  if (status === 502) return "UPSTREAM_ERROR";
  return "INTERNAL";
}

async function parseJsonSafe(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function buildApiError(status, payload, fallbackMessage) {
  const errObj = payload && typeof payload === "object" ? payload.error : null;
  if (errObj && typeof errObj === "object") {
    return new ApiError({
      status,
      code: errObj.code || defaultCodeForStatus(status),
      message: errObj.message || fallbackMessage || "Request failed",
      details: errObj.details || [],
    });
  }
  return new ApiError({
    status,
    code: defaultCodeForStatus(status),
    message: fallbackMessage || "Request failed",
    details: [],
  });
}

function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function isRetryableNetworkError(err) {
  return err?.name !== "AbortError" && !(err instanceof ApiError);
}

async function executeWithColdStartRetry(url, fetchInit, timing) {
  const {
    coldStartDelayMs = DEFAULT_COLD_START_DELAY_MS,
    maxRetryDurationMs = DEFAULT_MAX_RETRY_DURATION_MS,
    initialBackoffMs = DEFAULT_INITIAL_BACKOFF_MS,
    maxBackoffMs = DEFAULT_MAX_BACKOFF_MS,
    retryOnNetworkError = true,
  } = timing;

  const startedAt = Date.now();
  let markedColdStart = false;

  const coldStartTimer = setTimeout(() => {
    markedColdStart = true;
    activeColdStartCount += 1;
    notifyColdStartListeners();
  }, coldStartDelayMs);

  try {
    let attempt = 0;
    while (true) {
      try {
        return await fetch(url, fetchInit);
      } catch (err) {
        if (!retryOnNetworkError || !isRetryableNetworkError(err)) {
          throw err;
        }
        const elapsed = Date.now() - startedAt;
        if (elapsed >= maxRetryDurationMs) {
          throw err;
        }
        const delay = Math.min(initialBackoffMs * 2 ** attempt, maxBackoffMs, maxRetryDurationMs - elapsed);
        attempt += 1;
        await wait(Math.max(delay, 0), fetchInit.signal);
      }
    }
  } finally {
    clearTimeout(coldStartTimer);
    if (markedColdStart) {
      activeColdStartCount = Math.max(0, activeColdStartCount - 1);
      notifyColdStartListeners();
    }
  }
}

async function refreshSession(timing) {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const response = await executeWithColdStartRetry(
        normalizePath("/auth/refresh"),
        {
          method: "POST",
          credentials: "include",
          headers: { Accept: "application/json" },
        },
        timing
      );
      if (!response.ok) {
        const payload = await parseJsonSafe(response);
        throw buildApiError(response.status, payload, response.statusText);
      }
      return parseJsonSafe(response);
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

export async function apiFetch(path, options = {}) {
  const {
    method = "GET",
    body,
    headers = {},
    signal,
    _retried = false,
    _skipRefresh = false,
    coldStartDelayMs = DEFAULT_COLD_START_DELAY_MS,
    maxRetryDurationMs = DEFAULT_MAX_RETRY_DURATION_MS,
    initialBackoffMs = DEFAULT_INITIAL_BACKOFF_MS,
    maxBackoffMs = DEFAULT_MAX_BACKOFF_MS,
    retryOnNetworkError = true,
  } = options;

  const requestHeaders = {
    Accept: "application/json",
    ...headers,
  };

  let serializedBody = body;
  if (
    body !== undefined &&
    body !== null &&
    typeof body === "object" &&
    !(body instanceof FormData) &&
    !(body instanceof Blob)
  ) {
    serializedBody = JSON.stringify(body);
    if (!requestHeaders["Content-Type"]) {
      requestHeaders["Content-Type"] = "application/json";
    }
  }

  const fetchInit = {
    method,
    credentials: "include",
    headers: requestHeaders,
    signal,
    ...(serializedBody !== undefined ? { body: serializedBody } : {}),
  };

  const timing = {
    coldStartDelayMs,
    maxRetryDurationMs,
    initialBackoffMs,
    maxBackoffMs,
    retryOnNetworkError,
  };

  const url = normalizePath(path);
  let response;
  try {
    response = await executeWithColdStartRetry(url, fetchInit, timing);
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError({
      status: 0,
      code: "NETWORK_ERROR",
      message: err?.message || "Unable to reach the server",
      details: [],
    });
  }

  const routePath = path.startsWith("/") ? path : `/${path}`;
  const canRefresh = !_retried && !_skipRefresh && !SKIP_REFRESH_PATHS.has(routePath);

  if (response.status === 401 && canRefresh) {
    try {
      await refreshSession(timing);
    } catch (refreshError) {
      unauthorizedHandler?.();
      throw refreshError;
    }

    return apiFetch(path, {
      ...options,
      _retried: true,
    });
  }

  const payload = await parseJsonSafe(response);

  if (!response.ok) {
    if (response.status === 401 && _retried) {
      unauthorizedHandler?.();
    }
    throw buildApiError(response.status, payload, response.statusText);
  }

  return payload;
}
