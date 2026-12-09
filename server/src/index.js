import "dotenv/config";
import { createApp } from "./app.js";
import { connectDb, disconnectDb } from "./config/db.js";
import { loadConfig } from "./config/env.js";
import { createLogger } from "./utils/logger.js";

const config = loadConfig();
const logger = createLogger({
  nodeEnv: config.nodeEnv,
  level: config.logLevel,
});

async function start() {
  await connectDb(config.mongodbUri, { logger });

  const app = createApp({ config, logger });
  const server = app.listen(config.port, () => {
    logger.info({ port: config.port }, "Server listening");
  });

  const shutdown = (signal) => {
    logger.info({ signal }, "Shutting down server");
    server.close(async () => {
      await disconnectDb({ logger });
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

start().catch((err) => {
  logger.error({ error: err.message }, "Failed to start server");
  process.exit(1);
});
