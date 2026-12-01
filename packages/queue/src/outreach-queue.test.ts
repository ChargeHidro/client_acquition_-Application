import { createLogger } from "@caa/logger";
import { Queue } from "bullmq";
import { afterAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { EnqueueTimeoutError } from "./enqueue-timeout.ts";
import { DRAFT_OUTREACH_JOB, OUTREACH_QUEUE_NAME } from "./jobs.ts";
import { createOutreachQueue } from "./outreach-queue.ts";

const TEST_KEY_PREFIX = "caa-test-outreach-queue";
const UNREACHABLE_REDIS_URL = "redis://127.0.0.1:1";
const SHORT_TIMEOUT_MS = 300;

const { REDIS_URL } = z.object({ REDIS_URL: z.url() }).parse(process.env);
const logger = createLogger("test", "silent");
const inspector = new Queue(OUTREACH_QUEUE_NAME, {
  connection: { url: REDIS_URL },
  prefix: TEST_KEY_PREFIX,
});

describe("outreach queue", () => {
  afterAll(async () => {
    await inspector.obliterate({ force: true });
    await inspector.close();
  });

  it("adds a drafting job under the configured key prefix", async () => {
    const queue = createOutreachQueue({ redisUrl: REDIS_URL, keyPrefix: TEST_KEY_PREFIX, logger });
    const companyId = crypto.randomUUID();

    await queue.enqueueDrafts({ companyId, step: 1 });
    await queue.close();
    const [job] = await inspector.getJobs(["waiting"]);

    expect(job?.name).toBe(DRAFT_OUTREACH_JOB);
    expect(job?.data).toEqual({ companyId, step: 1 });
  });

  it("gives up instead of hanging when Redis cannot be reached", async () => {
    const queue = createOutreachQueue({
      redisUrl: UNREACHABLE_REDIS_URL,
      keyPrefix: TEST_KEY_PREFIX,
      logger,
      enqueueTimeoutMs: SHORT_TIMEOUT_MS,
    });

    await expect(
      queue.enqueueDrafts({ companyId: crypto.randomUUID(), step: 0 }),
    ).rejects.toBeInstanceOf(EnqueueTimeoutError);
    await queue.close();
  });
});
