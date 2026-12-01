import { createDatabase } from "@caa/db";
import { createLogger } from "@caa/logger";
import { createApp } from "./app.ts";
import { loadConfig } from "./config.ts";
import { createOutreachQueue, createResearchQueue } from "@caa/queue";

const LISTEN_HOST = "127.0.0.1";

const config = loadConfig(process.env);
const logger = createLogger("server", config.logLevel);
const db = createDatabase(config.databaseUrl);
const researchQueue = createResearchQueue({
  redisUrl: config.redisUrl,
  keyPrefix: config.redisKeyPrefix,
  logger,
});

const outreachQueue = createOutreachQueue({
  redisUrl: config.redisUrl,
  keyPrefix: config.redisKeyPrefix,
  logger,
});

const server = createApp({
  db,
  researchQueue,
  outreachQueue,
  encryptionKey: config.encryptionKey,
  logger,
}).listen(config.port, LISTEN_HOST, () => {
  logger.info({ url: `http://${LISTEN_HOST}:${String(config.port)}` }, "API server listening");
});

async function shutDown(signal: NodeJS.Signals): Promise<void> {
  logger.info({ signal }, "Shutting down");
  server.close();
  await researchQueue.close();
  await outreachQueue.close();
  await db.destroy();
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, (received) => {
    void shutDown(received);
  });
}
