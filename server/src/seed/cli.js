import "dotenv/config";
import { connectDb, disconnectDb } from "../config/db.js";
import { loadConfig } from "../config/env.js";
import { createLogger } from "../utils/logger.js";
import { runSeed } from "./seed.js";

const config = loadConfig();
const logger = createLogger({
  nodeEnv: config.nodeEnv,
  level: config.logLevel,
});

async function main() {
  await connectDb(config.mongodbUri, { logger });
  try {
    await runSeed({
      adminPassword: config.seedAdminPassword,
      authorityPassword: config.seedAuthorityPassword,
      logger,
    });
  } finally {
    await disconnectDb({ logger });
  }
}

main().catch((err) => {
  logger.error({ error: err.message }, "Seed failed");
  process.exit(1);
});
