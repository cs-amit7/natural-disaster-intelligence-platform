import { readFileSync } from "node:fs";
import express from "express";

const pkg = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf-8")
);

export function createApp() {
  const app = express();

  app.get("/api/health", (_req, res) => {
    res.status(200).json({
      status: "ok",
      uptime: Number(process.uptime().toFixed(3)),
      version: pkg.version,
    });
  });

  return app;
}
