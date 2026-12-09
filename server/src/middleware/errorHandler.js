import { AppError } from "../utils/AppError.js";
import { logger } from "../utils/logger.js";

export function notFoundHandler(req, _res, next) {
  next(
    new AppError(
      404,
      "NOT_FOUND",
      `Route ${req.method} ${req.originalUrl} not found`
    )
  );
}

export function createErrorHandler({
  nodeEnv = process.env.NODE_ENV ?? "development",
  log = logger,
} = {}) {
  return function errorHandler(err, req, res, _next) {
    let statusCode = 500;
    let code = "INTERNAL";
    let message = "Internal server error";
    let details = [];

    if (err instanceof AppError) {
      statusCode = err.statusCode;
      code = err.code;
      message = err.message;
      details = Array.isArray(err.details) ? err.details : [];
    } else if (
      err instanceof SyntaxError &&
      err.status === 400 &&
      "body" in err
    ) {
      statusCode = 400;
      code = "VALIDATION_ERROR";
      message = "Invalid JSON payload";
    } else if (nodeEnv !== "production" && err?.message) {
      message = err.message;
    }

    if (statusCode >= 500) {
      log.error(
        {
          err,
          statusCode,
          code,
          method: req.method,
          path: req.path,
        },
        "unhandled server error"
      );
    }

    res.status(statusCode).json({
      error: {
        code,
        message,
        details,
      },
    });
  };
}

export const errorHandler = createErrorHandler();
