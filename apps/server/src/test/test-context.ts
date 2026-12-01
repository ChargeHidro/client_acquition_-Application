import type { Database } from "@caa/db";
import { createDatabase, migrateToLatest } from "@caa/db";
import { clearAllTables, testDatabaseUrl } from "@caa/db/testing";
import { createLogger } from "@caa/logger";
import { generateEncryptionKey, parseEncryptionKey } from "@caa/secrets";
import type { Kysely } from "kysely";
import supertest from "supertest";
import { afterAll, beforeAll, beforeEach } from "vitest";
import { createApp } from "../app.ts";
import type { OutreachJobData, OutreachQueue, ResearchQueue } from "@caa/queue";

export interface FakeResearchQueue extends ResearchQueue {
  enqueuedRunIds: string[];
  failNextEnqueue: () => void;
}

function createFakeResearchQueue(): FakeResearchQueue {
  let shouldFail = false;
  const enqueuedRunIds: string[] = [];
  return {
    enqueuedRunIds,
    failNextEnqueue: () => {
      shouldFail = true;
    },
    enqueue: (researchRunId) => {
      if (shouldFail) {
        shouldFail = false;
        return Promise.reject(new Error("Redis is not reachable"));
      }
      enqueuedRunIds.push(researchRunId);
      return Promise.resolve();
    },
    close: () => Promise.resolve(),
  };
}

export interface FakeOutreachQueue extends OutreachQueue {
  jobs: OutreachJobData[];
  failNextEnqueue: () => void;
}

function createFakeOutreachQueue(): FakeOutreachQueue {
  let shouldFail = false;
  const jobs: OutreachJobData[] = [];
  return {
    jobs,
    failNextEnqueue: () => {
      shouldFail = true;
    },
    enqueueDrafts: (job) => {
      if (shouldFail) {
        shouldFail = false;
        return Promise.reject(new Error("Redis is not reachable"));
      }
      jobs.push(job);
      return Promise.resolve();
    },
    close: () => Promise.resolve(),
  };
}

export interface TestContext {
  db: Kysely<Database>;
  queue: FakeResearchQueue;
  outreachQueue: FakeOutreachQueue;
  api: () => ReturnType<typeof supertest>;
}

export function useTestContext(): TestContext {
  const db = createDatabase(testDatabaseUrl());
  const queue = createFakeResearchQueue();
  const outreachQueue = createFakeOutreachQueue();
  const app = createApp({
    db,
    researchQueue: queue,
    outreachQueue,
    encryptionKey: parseEncryptionKey(generateEncryptionKey()),
    logger: createLogger("test", "silent"),
  });

  beforeAll(async () => {
    await migrateToLatest(db);
  });

  beforeEach(async () => {
    await clearAllTables(db);
    queue.enqueuedRunIds.length = 0;
    outreachQueue.jobs.length = 0;
  });

  afterAll(async () => {
    await db.destroy();
  });

  return { db, queue, outreachQueue, api: () => supertest(app) };
}
