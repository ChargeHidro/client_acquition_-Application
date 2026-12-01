import type { Database } from "@caa/db";
import type { Logger } from "@caa/logger";
import { Queue, UnrecoverableError, Worker } from "bullmq";
import type { Kysely } from "kysely";
import { clearOldPageContent } from "./tools/tool-records.ts";

const MAINTENANCE_QUEUE = "maintenance";
const CLEAR_PAGE_TEXT_JOB = "clear-old-page-text";
const PAGE_TEXT_RETENTION_DAYS = 30;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const JOBS_TO_KEEP = 30;

interface MaintenanceOptions {
  db: Kysely<Database>;
  redisUrl: string;
  keyPrefix: string;
  logger: Logger;
}

export interface Maintenance {
  close: () => Promise<void>;
}

export async function startMaintenance({
  db,
  redisUrl,
  keyPrefix,
  logger,
}: MaintenanceOptions): Promise<Maintenance> {
  const connection = { url: redisUrl, maxRetriesPerRequest: null };
  const queue = new Queue(MAINTENANCE_QUEUE, { connection, prefix: keyPrefix });
  await queue.upsertJobScheduler(
    CLEAR_PAGE_TEXT_JOB,
    { every: ONE_DAY_MS },
    {
      name: CLEAR_PAGE_TEXT_JOB,
      opts: { removeOnComplete: JOBS_TO_KEEP, removeOnFail: JOBS_TO_KEEP },
    },
  );

  const worker = new Worker(
    MAINTENANCE_QUEUE,
    async (job) => {
      if (job.name !== CLEAR_PAGE_TEXT_JOB) {
        throw new UnrecoverableError(`Unknown maintenance job ${job.name}`);
      }
      const cleared = await clearOldPageContent(db, PAGE_TEXT_RETENTION_DAYS);
      logger.info({ cleared }, "Cleared old page text");
    },
    { connection, prefix: keyPrefix },
  );
  worker.on("error", (error) => {
    logger.error({ err: error }, "Maintenance worker connection error");
  });

  return {
    close: async () => {
      await worker.close();
      await queue.close();
    },
  };
}
