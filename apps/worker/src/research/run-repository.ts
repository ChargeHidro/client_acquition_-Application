import type { Database } from "@caa/db";
import type { ResearchTarget } from "@caa/shared";
import { researchTargetSchema } from "@caa/shared";
import type { Kysely } from "kysely";
import { sql } from "kysely";

export async function claimQueuedRun(
  db: Kysely<Database>,
  researchRunId: string,
): Promise<ResearchTarget | null> {
  const row = await db
    .updateTable("researchRuns")
    .set({ status: "running", startedAt: sql<Date>`now()`, error: null })
    .where("id", "=", researchRunId)
    .where("status", "=", "queued")
    .returning(["industry", "area", "service", "minimumProjectValueLakh", "companyCount"])
    .executeTakeFirst();
  return row ? researchTargetSchema.parse(row) : null;
}

export async function findRunningTarget(
  db: Kysely<Database>,
  researchRunId: string,
): Promise<ResearchTarget | null> {
  const row = await db
    .selectFrom("researchRuns")
    .select(["industry", "area", "service", "minimumProjectValueLakh", "companyCount"])
    .where("id", "=", researchRunId)
    .where("status", "=", "running")
    .executeTakeFirst();
  return row ? researchTargetSchema.parse(row) : null;
}

export async function completeRun(db: Kysely<Database>, researchRunId: string): Promise<void> {
  await db
    .updateTable("researchRuns")
    .set({ status: "completed", completedAt: sql<Date>`now()` })
    .where("id", "=", researchRunId)
    .where("status", "=", "running")
    .execute();
}

export async function failRun(
  db: Kysely<Database>,
  researchRunId: string,
  error: string,
): Promise<void> {
  await db
    .updateTable("researchRuns")
    .set({ status: "failed", error, completedAt: sql<Date>`now()` })
    .where("id", "=", researchRunId)
    .where("status", "in", ["queued", "running"])
    .execute();
}

export async function noteRunProblem(
  db: Kysely<Database>,
  researchRunId: string,
  problem: string,
): Promise<void> {
  await db
    .updateTable("researchRuns")
    .set({ error: problem })
    .where("id", "=", researchRunId)
    .where("status", "=", "running")
    .execute();
}

export async function knownDomains(db: Kysely<Database>): Promise<Set<string>> {
  const rows = await db.selectFrom("companies").select("domain").execute();
  return new Set(rows.map((row) => row.domain));
}

export async function isKnownDomain(db: Kysely<Database>, domain: string): Promise<boolean> {
  const row = await db
    .selectFrom("companies")
    .select("id")
    .where("domain", "=", domain)
    .executeTakeFirst();
  return row !== undefined;
}
