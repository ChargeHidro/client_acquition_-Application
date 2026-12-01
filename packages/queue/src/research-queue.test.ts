import { createLogger } from "@caa/logger";
import { Queue } from "bullmq";
import { afterAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { DISCOVER_COMPANIES_JOB, RESEARCH_QUEUE_NAME } from "./jobs.ts";
import { EnqueueTimeoutError } from "./enqueue-timeout.ts";
import { createResearchQueue } from "./research-queue.ts";

const TEST_KEY_PREFIX = "caa-test-queue";
const UNREACHABLE_REDIS_URL = "redis://127.0.0.1:1";
const SHORT_TIMEOUT_MS = 300;

const { REDIS_URL } = z.object({ REDIS_URL: z.url() }).parse(process.env);
const logger = createLogger("test", "silent");
const inspector = new Queue(RESEARCH_QUEUE_NAME, {
  connection: { url: REDIS_URL },
  prefix: TEST_KEY_PREFIX,
});

describe("research queue", () => {
  afterAll(async () => {
    await inspector.obliterate({ force: true });
    await inspector.close();
  });

  it("adds a job for the run under the configured key prefix", async () => {
    const queue = createResearchQueue({ redisUrl: REDIS_URL, keyPrefix: TEST_KEY_PREFIX, logger });
    const researchRunId = crypto.randomUUID();

    await queue.enqueue(researchRunId);
    await queue.close();
    const job = await inspector.getJob(researchRunId);

    expect(job?.name).toBe(DISCOVER_COMPANIES_JOB);
    expect(job?.data).toEqual({ researchRunId });
    expect(await job?.getState()).toBe("waiting");
  });

  it("gives up instead of hanging when Redis cannot be reached", async () => {
    const queue = createResearchQueue({
      redisUrl: UNREACHABLE_REDIS_URL,
      keyPrefix: TEST_KEY_PREFIX,
      logger,
      enqueueTimeoutMs: SHORT_TIMEOUT_MS,
    });

    await expect(queue.enqueue(crypto.randomUUID())).rejects.toBeInstanceOf(EnqueueTimeoutError);
    await queue.close();
  });
});
