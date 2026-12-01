import type { Logger } from "@caa/logger";
import { Queue } from "bullmq";
import type { RunJobData } from "./jobs.ts";
import { DEFAULT_ENQUEUE_TIMEOUT_MS, withTimeout } from "./enqueue-timeout.ts";
import { DISCOVER_COMPANIES_JOB, RESEARCH_QUEUE_NAME } from "./jobs.ts";

const COMPLETED_JOBS_TO_KEEP = 1000;
const FAILED_JOBS_TO_KEEP = 5000;
const DISCOVERY_ATTEMPTS = 2;
const DEFAULT_RETRY_DELAY_MS = 10_000;

export interface ResearchQueue {
  enqueue: (researchRunId: string) => Promise<void>;
  close: () => Promise<void>;
}

interface ResearchQueueOptions {
  redisUrl: string;
  keyPrefix: string;
  logger: Logger;
  enqueueTimeoutMs?: number;
  retryDelayMs?: number;
}

export function createResearchQueue({
  redisUrl,
  keyPrefix,
  logger,
  enqueueTimeoutMs = DEFAULT_ENQUEUE_TIMEOUT_MS,
  retryDelayMs = DEFAULT_RETRY_DELAY_MS,
}: ResearchQueueOptions): ResearchQueue {
  const queue = new Queue<RunJobData>(RESEARCH_QUEUE_NAME, {
    connection: { url: redisUrl, enableOfflineQueue: false },
    prefix: keyPrefix,
  });

  queue.on("error", (error) => {
    logger.warn({ err: error }, "Research queue connection error");
  });

  return {
    enqueue: async (researchRunId) => {
      await withTimeout(
        queue.add(
          DISCOVER_COMPANIES_JOB,
          { researchRunId },
          {
            jobId: researchRunId,
            attempts: DISCOVERY_ATTEMPTS,
            backoff: { type: "exponential", delay: retryDelayMs },
            removeOnComplete: COMPLETED_JOBS_TO_KEEP,
            removeOnFail: FAILED_JOBS_TO_KEEP,
          },
        ),
        enqueueTimeoutMs,
      );
    },
    close: () => queue.close(),
  };
}
