import "dotenv/config";
import { createApp } from "./app.js";
import { loadConfig } from "./config/env.js";
import { createLogger } from "./utils/logger.js";

const config = loadConfig();
const logger = createLogger({
  nodeEnv: config.nodeEnv,
  level: config.logLevel,
});

const app = createApp({ config, logger });

app.listen(config.port, () => {
  logger.info({ port: config.port }, "Server listening");
});
