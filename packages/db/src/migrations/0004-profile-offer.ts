import type { Kysely } from "kysely";
import { sql } from "kysely";
import type { Migration } from "kysely/migration";

async function up(db: Kysely<unknown>): Promise<void> {
  await sql`ALTER TABLE profile ADD COLUMN offer text NOT NULL DEFAULT ''`.execute(db);
}

async function down(db: Kysely<unknown>): Promise<void> {
  await sql`ALTER TABLE profile DROP COLUMN offer`.execute(db);
}

export const profileOffer: Migration = { up, down };
