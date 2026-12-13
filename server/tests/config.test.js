import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config/env.js";

const VALID_MONGO_URI = "mongodb://localhost:27017/ndip-test";

describe("loadConfig", () => {
  it("loads valid defaults and optional placeholders", () => {
    const config = loadConfig({
      NODE_ENV: "development",
      PORT: "5000",
      CLIENT_ORIGIN: "http://localhost:5173",
      MONGODB_URI: VALID_MONGO_URI,
      CLOUDINARY_CLOUD_NAME: "",
    });

    expect(config.nodeEnv).toBe("development");
    expect(config.port).toBe(5000);
    expect(config.trustProxyHops).toBe(1);
    expect(config.mongodbUri).toBe(VALID_MONGO_URI);
    expect(config.clientOrigins).toEqual(["http://localhost:5173"]);
    expect(config.cloudinary.cloudName).toBeUndefined();
  });

  it("parses comma-separated CLIENT_ORIGIN values", () => {
    const config = loadConfig({
      NODE_ENV: "production",
      PORT: "8080",
      CLIENT_ORIGIN: "http://localhost:5173, https://ndip.example.com ",
      MONGODB_URI: VALID_MONGO_URI,
    });

    expect(config.port).toBe(8080);
    expect(config.clientOrigins).toEqual([
      "http://localhost:5173",
      "https://ndip.example.com",
    ]);
  });

  it("fails fast when MONGODB_URI is missing or invalid", () => {
    expect(() =>
      loadConfig({
        NODE_ENV: "development",
        PORT: "5000",
        CLIENT_ORIGIN: "http://localhost:5173",
      })
    ).toThrow(/Invalid environment configuration:.*MONGODB_URI/);

    expect(() =>
      loadConfig({
        NODE_ENV: "development",
        PORT: "5000",
        CLIENT_ORIGIN: "http://localhost:5173",
        MONGODB_URI: "postgres://localhost:5432/ndip",
      })
    ).toThrow(/Invalid environment configuration:.*MONGODB_URI/);
  });

  it("fails fast on invalid NODE_ENV", () => {
    expect(() =>
      loadConfig({
        NODE_ENV: "staging",
        PORT: "5000",
        CLIENT_ORIGIN: "http://localhost:5173",
        MONGODB_URI: VALID_MONGO_URI,
      })
    ).toThrow(/Invalid environment configuration:.*NODE_ENV/);
  });

  it("fails fast on invalid PORT", () => {
    expect(() =>
      loadConfig({
        NODE_ENV: "development",
        PORT: "not-a-number",
        CLIENT_ORIGIN: "http://localhost:5173",
        MONGODB_URI: VALID_MONGO_URI,
      })
    ).toThrow(/Invalid environment configuration:.*PORT/);

    expect(() =>
      loadConfig({
        NODE_ENV: "development",
        PORT: "70000",
        CLIENT_ORIGIN: "http://localhost:5173",
        MONGODB_URI: VALID_MONGO_URI,
      })
    ).toThrow(/Invalid environment configuration:.*PORT/);
  });

  it("fails fast when CLIENT_ORIGIN is invalid or missing in production", () => {
    expect(() =>
      loadConfig({
        NODE_ENV: "development",
        PORT: "5000",
        CLIENT_ORIGIN: "not-a-valid-url",
        MONGODB_URI: VALID_MONGO_URI,
      })
    ).toThrow(/Invalid environment configuration:.*CLIENT_ORIGIN/);

    expect(() =>
      loadConfig({
        NODE_ENV: "development",
        PORT: "5000",
        CLIENT_ORIGIN: "",
        MONGODB_URI: VALID_MONGO_URI,
      })
    ).toThrow(/Invalid environment configuration:.*CLIENT_ORIGIN/);

    expect(() =>
      loadConfig({
        NODE_ENV: "production",
        PORT: "5000",
        MONGODB_URI: VALID_MONGO_URI,
      })
    ).toThrow(/Invalid environment configuration:.*CLIENT_ORIGIN/);
  });

  it("parses TRUST_PROXY_HOPS within 0-3 and rejects invalid values", () => {
    for (const hops of ["0", "1", "2", "3"]) {
      const config = loadConfig({
        NODE_ENV: "production",
        PORT: "5000",
        TRUST_PROXY_HOPS: hops,
        CLIENT_ORIGIN: "https://ndip.example.com",
        MONGODB_URI: VALID_MONGO_URI,
      });
      expect(config.trustProxyHops).toBe(Number(hops));
    }

    const emptyDefault = loadConfig({
      NODE_ENV: "production",
      PORT: "5000",
      TRUST_PROXY_HOPS: "",
      CLIENT_ORIGIN: "https://ndip.example.com",
      MONGODB_URI: VALID_MONGO_URI,
    });
    expect(emptyDefault.trustProxyHops).toBe(1);

    for (const invalid of ["-1", "4", "1.5", "not-a-number"]) {
      expect(() =>
        loadConfig({
          NODE_ENV: "production",
          PORT: "5000",
          TRUST_PROXY_HOPS: invalid,
          CLIENT_ORIGIN: "https://ndip.example.com",
          MONGODB_URI: VALID_MONGO_URI,
        })
      ).toThrow(/Invalid environment configuration:.*TRUST_PROXY_HOPS/);
    }
  });
});
