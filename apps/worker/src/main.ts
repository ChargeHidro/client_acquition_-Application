import { createDatabase } from "@caa/db";
import { createLogger } from "@caa/logger";
import { Redis } from "ioredis";
import { loadConfig } from "./config.ts";
import { startMaintenance } from "./maintenance.ts";
import { startOutreachWorker } from "./outreach/outreach-worker.ts";
import { createLiveServices } from "./research/live-services.ts";
import { startResearchWorkers } from "./research/research-workers.ts";
import { connectWebReader } from "./tools/web-reader.ts";

const config = loadConfig(process.env);
const logger = createLogger("worker", config.logLevel);
const db = createDatabase(config.databaseUrl);
const redis = new Redis(config.redisUrl);

const webReader = await connectWebReader(config.logLevel);
const { tools } = await webReader.client.listTools();
logger.info({ tools: tools.map((tool) => tool.name) }, "Web reader connected");

const maintenance = await startMaintenance({
  db,
  redisUrl: config.redisUrl,
  keyPrefix: config.redisKeyPrefix,
  logger,
});

const services = createLiveServices({ config, db, redis, webReader: webReader.tools, logger });
const workers = startResearchWorkers({
  db,
  redisUrl: config.redisUrl,
  keyPrefix: config.redisKeyPrefix,
  logger,
  services,
  companyConcurrency: config.companyConcurrency,
});
const outreachWorker = startOutreachWorker({
  db,
  redisUrl: config.redisUrl,
  keyPrefix: config.redisKeyPrefix,
  llm: services.llm,
  logger,
});

logger.info(
  { companyConcurrency: config.companyConcurrency, model: config.geminiModel },
  "Research worker started",
);

async function shutDown(signal: NodeJS.Signals): Promise<void> {
  logger.info({ signal }, "Shutting down");
  await workers.close();
  await outreachWorker.close();
  await maintenance.close();
  await webReader.close();
  redis.disconnect();
  await db.destroy();
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, (received) => {
    void shutDown(received);
  });
}
