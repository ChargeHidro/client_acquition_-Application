import type { Kysely } from "kysely";
import { sql } from "kysely";
import { z } from "zod";
import type { Database } from "./schema.ts";

const TEST_DATABASE_SUFFIX = "_test";

const testEnvSchema = z.object({
  TEST_DATABASE_URL: z
    .url({ protocol: /^postgres(ql)?$/ })
    .refine((url) => new URL(url).pathname.endsWith(TEST_DATABASE_SUFFIX), {
      error: `The test database name must end with ${TEST_DATABASE_SUFFIX}`,
    }),
});

export function testDatabaseUrl(): string {
  return testEnvSchema.parse(process.env).TEST_DATABASE_URL;
}

export async function clearAllTables(db: Kysely<Database>): Promise<void> {
  await sql`
    TRUNCATE profile, api_keys, research_runs, companies, score_items,
      page_captures, evidence, contacts, tool_calls, company_channels, lead_activities,
      outreach_drafts RESTART IDENTITY CASCADE
  `.execute(db);
}
