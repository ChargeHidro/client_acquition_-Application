import { randomUUID } from "node:crypto";
import type { Logger } from "@caa/logger";
import { Queue } from "bullmq";
import { DEFAULT_ENQUEUE_TIMEOUT_MS, withTimeout } from "./enqueue-timeout.ts";
import type { OutreachJobData } from "./jobs.ts";
import { DRAFT_OUTREACH_JOB, OUTREACH_QUEUE_NAME } from "./jobs.ts";

const JOBS_TO_KEEP = 500;

export interface OutreachQueue {
  enqueueDrafts: (job: OutreachJobData) => Promise<void>;
  close: () => Promise<void>;
}

interface OutreachQueueOptions {
  redisUrl: string;
  keyPrefix: string;
  logger: Logger;
  enqueueTimeoutMs?: number;
}

export function createOutreachQueue({
  redisUrl,
  keyPrefix,
  logger,
  enqueueTimeoutMs = DEFAULT_ENQUEUE_TIMEOUT_MS,
}: OutreachQueueOptions): OutreachQueue {
  const queue = new Queue<OutreachJobData>(OUTREACH_QUEUE_NAME, {
    connection: { url: redisUrl, enableOfflineQueue: false },
    prefix: keyPrefix,
  });

  queue.on("error", (error) => {
    logger.warn({ err: error }, "Outreach queue connection error");
  });

  return {
    enqueueDrafts: async (job) => {
      await withTimeout(
        queue.add(DRAFT_OUTREACH_JOB, job, {
          jobId: randomUUID(),
          removeOnComplete: JOBS_TO_KEEP,
          removeOnFail: JOBS_TO_KEEP,
        }),
        enqueueTimeoutMs,
      );
    },
    close: () => queue.close(),
  };
}
