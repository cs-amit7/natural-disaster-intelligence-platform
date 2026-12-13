import { z } from "zod";

const emptyToUndefined = (value) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const optionalString = z.preprocess(
  emptyToUndefined,
  z.string().trim().min(1).optional()
);

function parseClientOrigins(rawOrigin) {
  const origins = rawOrigin
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (origins.length === 0) {
    throw new Error("CLIENT_ORIGIN must contain at least one origin");
  }

  for (const origin of origins) {
    let parsed;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error(`Invalid origin URL in CLIENT_ORIGIN: "${origin}"`);
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error(
        `CLIENT_ORIGIN must use http or https protocol: "${origin}"`
      );
    }
  }

  return origins;
}

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),
    PORT: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).max(65535).default(5000)
    ),
    TRUST_PROXY_HOPS: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(0).max(3).default(1)
    ),
    CLIENT_ORIGIN: z.string().optional(),
    LOG_LEVEL: z.preprocess(
      emptyToUndefined,
      z
        .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
        .optional()
    ),
    MONGODB_URI: z
      .string({ error: "MONGODB_URI is required" })
      .trim()
      .min(1, "MONGODB_URI is required")
      .refine(
        (val) =>
          val.startsWith("mongodb://") || val.startsWith("mongodb+srv://"),
        "MONGODB_URI must start with mongodb:// or mongodb+srv://"
      ),
    JWT_ACCESS_SECRET: optionalString,
    JWT_REFRESH_SECRET: optionalString,
    COOKIE_DOMAIN: optionalString,
    COOKIE_SAMESITE: z.preprocess(
      emptyToUndefined,
      z.enum(["lax", "strict", "none"]).optional()
    ),
    ML_SERVICE_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
    ML_SERVICE_KEY: optionalString,
    INTERNAL_INGEST_KEY: optionalString,
    CLOUDINARY_CLOUD_NAME: optionalString,
    CLOUDINARY_API_KEY: optionalString,
    CLOUDINARY_API_SECRET: optionalString,
    FIRMS_MAP_KEY: optionalString,
    EMAIL_PROVIDER_API_KEY: optionalString,
    EMAIL_FROM: optionalString,
    SEED_ADMIN_PASSWORD: optionalString,
    SEED_AUTHORITY_PASSWORD: optionalString,
  })
  .superRefine((data, ctx) => {
    const rawOrigin = data.CLIENT_ORIGIN;

    if (rawOrigin === undefined) {
      if (data.NODE_ENV === "production") {
        ctx.addIssue({
          code: "custom",
          path: ["CLIENT_ORIGIN"],
          message: "CLIENT_ORIGIN is required in production",
        });
      }
      return;
    }

    if (rawOrigin.trim() === "") {
      ctx.addIssue({
        code: "custom",
        path: ["CLIENT_ORIGIN"],
        message: "CLIENT_ORIGIN cannot be empty",
      });
      return;
    }

    try {
      parseClientOrigins(rawOrigin);
    } catch (err) {
      ctx.addIssue({
        code: "custom",
        path: ["CLIENT_ORIGIN"],
        message: err.message,
      });
    }
  });

export function loadConfig(env = process.env) {
  const result = envSchema.safeParse(env);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  const parsed = result.data;
  const rawClientOrigin = parsed.CLIENT_ORIGIN ?? "http://localhost:5173";
  const clientOrigins = parseClientOrigins(rawClientOrigin);

  return {
    nodeEnv: parsed.NODE_ENV,
    port: parsed.PORT,
    trustProxyHops: parsed.TRUST_PROXY_HOPS,
    clientOrigin: rawClientOrigin,
    clientOrigins,
    logLevel: parsed.LOG_LEVEL,
    mongodbUri: parsed.MONGODB_URI,
    jwtAccessSecret: parsed.JWT_ACCESS_SECRET,
    jwtRefreshSecret: parsed.JWT_REFRESH_SECRET,
    cookieDomain: parsed.COOKIE_DOMAIN,
    cookieSameSite: parsed.COOKIE_SAMESITE,
    mlServiceUrl: parsed.ML_SERVICE_URL,
    mlServiceKey: parsed.ML_SERVICE_KEY,
    internalIngestKey: parsed.INTERNAL_INGEST_KEY,
    cloudinary: {
      cloudName: parsed.CLOUDINARY_CLOUD_NAME,
      apiKey: parsed.CLOUDINARY_API_KEY,
      apiSecret: parsed.CLOUDINARY_API_SECRET,
    },
    firmsMapKey: parsed.FIRMS_MAP_KEY,
    emailProviderApiKey: parsed.EMAIL_PROVIDER_API_KEY,
    emailFrom: parsed.EMAIL_FROM,
    seedAdminPassword: parsed.SEED_ADMIN_PASSWORD,
    seedAuthorityPassword: parsed.SEED_AUTHORITY_PASSWORD,
  };
}
