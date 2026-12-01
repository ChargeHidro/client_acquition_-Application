import type { Database } from "@caa/db";
import type { ToolSource } from "@caa/shared";
import type { Kysely } from "kysely";
import { sql } from "kysely";

export type ToolOutcome = "success" | "failure" | "cached" | "blocked";

export interface ToolCallRecord {
  source: ToolSource;
  tool: string;
  researchRunId: string | null;
  credits: number;
  outcome: ToolOutcome;
  durationMs: number;
}

export async function recordToolCall(db: Kysely<Database>, record: ToolCallRecord): Promise<void> {
  await db
    .insertInto("toolCalls")
    .values({
      provider: record.source,
      tool: record.tool,
      researchRunId: record.researchRunId,
      credits: record.credits,
      outcome: record.outcome,
      durationMs: Math.max(0, Math.round(record.durationMs)),
    })
    .execute();
}

export interface PageCaptureInput {
  url: string;
  contentHash: string;
  content: string;
}

export async function savePageCapture(
  db: Kysely<Database>,
  capture: PageCaptureInput,
): Promise<string> {
  const existing = await db
    .selectFrom("pageCaptures")
    .select("id")
    .where("url", "=", capture.url)
    .where("contentHash", "=", capture.contentHash)
    .where("content", "is not", null)
    .executeTakeFirst();
  if (existing) return existing.id;
  const inserted = await db
    .insertInto("pageCaptures")
    .values(capture)
    .returning("id")
    .executeTakeFirstOrThrow();
  return inserted.id;
}

export async function clearOldPageContent(
  db: Kysely<Database>,
  olderThanDays: number,
): Promise<number> {
  const result = await db
    .updateTable("pageCaptures")
    .set({ content: null })
    .where("content", "is not", null)
    .where("fetchedAt", "<", sql<Date>`now() - make_interval(days => ${olderThanDays})`)
    .executeTakeFirst();
  return Number(result.numUpdatedRows);
}
