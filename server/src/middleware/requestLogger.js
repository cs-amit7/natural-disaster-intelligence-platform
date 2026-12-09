import { logger } from "../utils/logger.js";

export function createRequestLogger(log = logger) {
  return function requestLogger(req, res, next) {
    const startNs = process.hrtime.bigint();

    res.on("finish", () => {
      const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
      const meta = {
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        durationMs: Number(durationMs.toFixed(2)),
        ip: req.ip,
      };

      if (res.statusCode >= 500) {
        log.error(meta, "request failed");
      } else if (res.statusCode >= 400) {
        log.warn(meta, "request client error");
      } else {
        log.info(meta, "request completed");
      }
    });

    next();
  };
}
