import type { Kysely } from "kysely";
import { sql } from "kysely";
import type { Migration } from "kysely/migration";

async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    ALTER TABLE tool_calls
      DROP CONSTRAINT tool_calls_provider_check,
      ADD CONSTRAINT tool_calls_provider_check CHECK (provider IN (
        'gemini', 'google-places', 'tavily', 'hunter', 'web-reader', 'openstreetmap'
      ))
  `.execute(db);
  await sql`CREATE INDEX page_captures_url_hash_idx ON page_captures (url, content_hash)`.execute(
    db,
  );
}

async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP INDEX page_captures_url_hash_idx`.execute(db);
  await sql`DELETE FROM tool_calls WHERE provider IN ('web-reader', 'openstreetmap')`.execute(db);
  await sql`
    ALTER TABLE tool_calls
      DROP CONSTRAINT tool_calls_provider_check,
      ADD CONSTRAINT tool_calls_provider_check CHECK (provider IN (
        'gemini', 'google-places', 'tavily', 'hunter'
      ))
  `.execute(db);
}

export const freeToolSources: Migration = { up, down };
