import type { Database, ResearchRunRow } from "@caa/db";
import type { ResearchRun, ResearchTarget } from "@caa/shared";
import { researchRunSchema } from "@caa/shared";
import type { Kysely } from "kysely";

const RESEARCH_RUN_LIST_LIMIT = 50;

function toResearchRun(row: ResearchRunRow): ResearchRun {
  return researchRunSchema.parse({
    id: row.id,
    target: {
      industry: row.industry,
      area: row.area,
      service: row.service,
      minimumProjectValueLakh: row.minimumProjectValueLakh,
      companyCount: row.companyCount,
    },
    status: row.status,
    companiesProcessed: row.companiesProcessed,
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null,
    error: row.error,
  });
}

export async function listResearchRuns(db: Kysely<Database>): Promise<ResearchRun[]> {
  const rows = await db
    .selectFrom("researchRuns")
    .selectAll()
    .orderBy("createdAt", "desc")
    .limit(RESEARCH_RUN_LIST_LIMIT)
    .execute();
  return rows.map(toResearchRun);
}

export async function createResearchRun(
  db: Kysely<Database>,
  target: ResearchTarget,
): Promise<ResearchRun> {
  const row = await db
    .insertInto("researchRuns")
    .values(target)
    .returningAll()
    .executeTakeFirstOrThrow();
  return toResearchRun(row);
}

export async function markResearchRunFailed(
  db: Kysely<Database>,
  researchRunId: string,
  error: string,
): Promise<void> {
  await db
    .updateTable("researchRuns")
    .set({ status: "failed", error, completedAt: new Date() })
    .where("id", "=", researchRunId)
    .execute();
}
