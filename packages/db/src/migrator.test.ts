import type { Kysely } from "kysely";
import { sql } from "kysely";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./create-database.ts";
import { migrateToLatest, rollBackAllMigrations } from "./migrator.ts";
import type { Database } from "./schema.ts";
import { testDatabaseUrl } from "./testing.ts";

const APP_TABLES = [
  "api_keys",
  "companies",
  "company_channels",
  "contacts",
  "evidence",
  "lead_activities",
  "outreach_drafts",
  "page_captures",
  "profile",
  "research_runs",
  "score_items",
  "tool_calls",
];

async function appTableNames(db: Kysely<Database>): Promise<string[]> {
  const { rows } = await sql<{ tableName: string }>`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name NOT LIKE 'kysely_%'
    ORDER BY table_name
  `.execute(db);
  return rows.map((row) => row.tableName);
}

describe("migrations", () => {
  let db: Kysely<Database>;

  beforeAll(async () => {
    db = createDatabase(testDatabaseUrl());
    await rollBackAllMigrations(db);
  });

  afterAll(async () => {
    await migrateToLatest(db);
    await db.destroy();
  });

  it("creates every table, then removes them all on the way down", async () => {
    await migrateToLatest(db);
    expect(await appTableNames(db)).toEqual(APP_TABLES);

    await rollBackAllMigrations(db);
    expect(await appTableNames(db)).toEqual([]);
  });

  it("can run up again after a full rollback", async () => {
    await migrateToLatest(db);

    expect(await appTableNames(db)).toEqual(APP_TABLES);
  });

  it("allows only one profile row", async () => {
    await migrateToLatest(db);
    const profile = {
      fullName: "Test",
      services: ["mvp"],
      hunterMinimumScore: 70,
      defaultCompanyCount: 20,
    };
    await db.insertInto("profile").values(profile).execute();

    await expect(
      db
        .insertInto("profile")
        .values({ ...profile, id: 2 })
        .execute(),
    ).rejects.toThrow();
    await db.deleteFrom("profile").execute();
  });
});
