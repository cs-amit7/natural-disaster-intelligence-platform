import pino from "pino";

export const REDACT_PATHS = [
  "password",
  "passwordHash",
  "token",
  "accessToken",
  "refreshToken",
  "refreshTokenHash",
  "cookie",
  "cookies",
  "authorization",
  "*.password",
  "*.passwordHash",
  "*.token",
  "*.accessToken",
  "*.refreshToken",
  "*.refreshTokenHash",
  "*.cookie",
  "*.cookies",
  "*.authorization",
  "req.headers.cookie",
  "req.headers.authorization",
  'res.headers["set-cookie"]',
];

export function createLogger(options = {}) {
  const nodeEnv = options.nodeEnv ?? process.env.NODE_ENV ?? "development";
  const level = options.level ?? (nodeEnv === "test" ? "silent" : "info");

  const pinoOptions = {
    level,
    redact: {
      paths: REDACT_PATHS,
      censor: "[REDACTED]",
    },
    base: {
      service: "ndip-server",
      env: nodeEnv,
    },
  };

  if (options.destination) {
    return pino(pinoOptions, options.destination);
  }

  if (nodeEnv === "development") {
    pinoOptions.transport = {
      target: "pino-pretty",
      options: {
        colorize: true,
        translateTime: "SYS:standard",
        ignore: "pid,hostname",
      },
    };
  }

  return pino(pinoOptions);
}

export const logger = createLogger();
