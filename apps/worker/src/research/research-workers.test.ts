import type { Database } from "@caa/db";
import { createDatabase, migrateToLatest } from "@caa/db";
import { clearAllTables, testDatabaseUrl } from "@caa/db/testing";
import { createLogger } from "@caa/logger";
import { COMPANY_QUEUE_NAME, RESEARCH_QUEUE_NAME, createResearchQueue } from "@caa/queue";
import { Queue } from "bullmq";
import type { Kysely } from "kysely";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import type { FakeServices } from "../test/fake-services.ts";
import { candidate, fakeServices, investigatedCompany } from "../test/fake-services.ts";
import { saveInvestigatedCompany } from "./company-repository.ts";
import { ResearchError } from "./research-services.ts";
import type { ResearchWorkers } from "./research-workers.ts";
import { startResearchWorkers } from "./research-workers.ts";

const KEY_PREFIX = "caa-test-worker";
const RETRY_DELAY_MS = 20;
const WAIT_OPTIONS = { timeout: 15_000, interval: 100 };

const { REDIS_URL } = z.object({ REDIS_URL: z.url() }).parse(process.env);
const logger = createLogger("test", "silent");
const db: Kysely<Database> = createDatabase(testDatabaseUrl());
const researchQueue = createResearchQueue({
  redisUrl: REDIS_URL,
  keyPrefix: KEY_PREFIX,
  logger,
  retryDelayMs: RETRY_DELAY_MS,
});
let workers: ResearchWorkers | undefined;

function start(services: FakeServices): void {
  workers = startResearchWorkers({
    db,
    redisUrl: REDIS_URL,
    keyPrefix: KEY_PREFIX,
    logger,
    services,
    companyConcurrency: 2,
    retryDelayMs: RETRY_DELAY_MS,
  });
}

async function createRun(companyCount: number, status = "queued"): Promise<string> {
  const run = await db
    .insertInto("researchRuns")
    .values({
      industry: "Manufacturing",
      area: "Delhi NCR",
      service: "erp-crm",
      minimumProjectValueLakh: 5,
      companyCount,
      status,
    })
    .returning("id")
    .executeTakeFirstOrThrow();
  return run.id;
}

async function startRun(companyCount: number): Promise<string> {
  const researchRunId = await createRun(companyCount);
  await researchQueue.enqueue(researchRunId);
  return researchRunId;
}

async function finishedRun(researchRunId: string) {
  return vi.waitFor(async () => {
    const run = await db
      .selectFrom("researchRuns")
      .select(["status", "companiesProcessed", "error", "startedAt", "completedAt"])
      .where("id", "=", researchRunId)
      .executeTakeFirstOrThrow();
    if (run.status === "queued" || run.status === "running") throw new Error(run.status);
    return run;
  }, WAIT_OPTIONS);
}

async function savedDomains(): Promise<string[]> {
  const rows = await db.selectFrom("companies").select("domain").orderBy("domain").execute();
  return rows.map((row) => row.domain);
}

async function obliterate(queueName: string): Promise<void> {
  const queue = new Queue(queueName, { connection: { url: REDIS_URL }, prefix: KEY_PREFIX });
  await queue.obliterate({ force: true });
  await queue.close();
}

describe("research workers", () => {
  beforeAll(async () => {
    await migrateToLatest(db);
  });

  beforeEach(async () => {
    await clearAllTables(db);
  });

  afterEach(async () => {
    await workers?.close();
    workers = undefined;
  });

  afterAll(async () => {
    await researchQueue.close();
    await obliterate(RESEARCH_QUEUE_NAME);
    await obliterate(COMPANY_QUEUE_NAME);
    await db.destroy();
  });

  it("researches every discovered company and completes the run", async () => {
    const services = fakeServices({
      candidates: [candidate("Alpha"), candidate("Beta"), candidate("Gamma")],
    });
    start(services);

    const run = await finishedRun(await startRun(3));

    expect(run).toMatchObject({ status: "completed", companiesProcessed: 3, error: null });
    expect(run.startedAt).not.toBeNull();
    expect(run.completedAt).not.toBeNull();
    expect(await savedDomains()).toEqual(["alpha.example", "beta.example", "gamma.example"]);
    const alpha = await db
      .selectFrom("companies")
      .select(["id", "totalScore", "reviewStatus"])
      .where("domain", "=", "alpha.example")
      .executeTakeFirstOrThrow();
    expect(alpha).toMatchObject({ totalScore: 75, reviewStatus: "pending" });
    const details = await Promise.all([
      db.selectFrom("scoreItems").select("points").where("companyId", "=", alpha.id).execute(),
      db.selectFrom("evidence").select("verified").where("companyId", "=", alpha.id).execute(),
      db.selectFrom("contacts").select("name").where("companyId", "=", alpha.id).execute(),
    ]);
    expect(details.map((rows) => rows.length)).toEqual([5, 1, 1]);
  });

  it("skips companies already in the database and stops at the requested count", async () => {
    const earlierRun = await createRun(1, "completed");
    await saveInvestigatedCompany(db, {
      researchRunId: earlierRun,
      domain: "alpha.example",
      company: investigatedCompany(candidate("Alpha")),
    });
    const services = fakeServices({
      candidates: [
        candidate("Alpha"),
        candidate("Beta"),
        candidate("Beta"),
        candidate("Gamma"),
        candidate("Delta"),
      ],
    });
    start(services);

    const run = await finishedRun(await startRun(2));

    expect(run).toMatchObject({ status: "completed", companiesProcessed: 2 });
    expect(services.discoveryRequests[0]?.knownDomains.has("alpha.example")).toBe(true);
    expect(services.investigatedDomains.toSorted()).toEqual(["beta.example", "gamma.example"]);
    expect(await savedDomains()).toEqual(["alpha.example", "beta.example", "gamma.example"]);
  });

  it("completes the run when one company keeps failing", async () => {
    const services = fakeServices({
      candidates: [candidate("Alpha"), candidate("Beta"), candidate("Gamma")],
      failingDomains: ["beta.example"],
    });
    start(services);

    const run = await finishedRun(await startRun(3));

    expect(run).toMatchObject({ status: "completed", companiesProcessed: 2 });
    expect(services.investigatedDomains.filter((domain) => domain === "beta.example")).toHaveLength(
      2,
    );
    expect(await savedDomains()).toEqual(["alpha.example", "gamma.example"]);
    expect(run.error).toBe(
      "Some companies could not be researched. Latest: Beta — Research failed unexpectedly. Check the worker logs for details.",
    );
  });

  it("skips a company with a research problem without retrying and shows why", async () => {
    const services = fakeServices({
      candidates: [candidate("Alpha"), candidate("Beta")],
      failingDomains: ["beta.example"],
      companyError: new ResearchError("Gemini's free daily request limit is used up."),
    });
    start(services);

    const run = await finishedRun(await startRun(2));

    expect(run).toMatchObject({
      status: "completed",
      companiesProcessed: 1,
      error:
        "Some companies could not be researched. Latest: Beta — Gemini's free daily request limit is used up.",
    });
    expect(services.investigatedDomains.filter((domain) => domain === "beta.example")).toHaveLength(
      1,
    );
  });

  it("completes with nothing to do when no new companies are found", async () => {
    start(fakeServices({ candidates: [] }));

    const run = await finishedRun(await startRun(5));

    expect(run).toMatchObject({ status: "completed", companiesProcessed: 0 });
  });

  it("fails the run with the reason when research cannot start, without retrying", async () => {
    const services = fakeServices({
      candidates: [],
      discoveryError: new ResearchError("The research agent is not connected yet."),
    });
    start(services);

    const run = await finishedRun(await startRun(3));

    expect(run).toMatchObject({
      status: "failed",
      error: "The research agent is not connected yet.",
    });
    expect(services.discoveryRequests).toHaveLength(1);
  });

  it("retries an unexpected error, then fails with a safe message", async () => {
    const services = fakeServices({
      candidates: [],
      discoveryError: new Error("connect ECONNREFUSED https://api.example/?key=secret"),
    });
    start(services);

    const run = await finishedRun(await startRun(3));

    expect(run.status).toBe("failed");
    expect(run.error).toBe("Research failed unexpectedly. Check the worker logs for details.");
    expect(services.discoveryRequests).toHaveLength(2);
  });

  it("ignores a job for a run that is no longer queued", async () => {
    const services = fakeServices({ candidates: [candidate("Alpha")] });
    start(services);
    const researchRunId = await createRun(3, "failed");

    await researchQueue.enqueue(researchRunId);
    const queue = new Queue(RESEARCH_QUEUE_NAME, {
      connection: { url: REDIS_URL },
      prefix: KEY_PREFIX,
    });
    await vi.waitFor(async () => {
      expect(await queue.getJobState(researchRunId)).toBe("completed");
    }, WAIT_OPTIONS);
    await queue.close();

    expect(services.discoveryRequests).toHaveLength(0);
  });
});
