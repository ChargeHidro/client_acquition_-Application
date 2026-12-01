import type { Kysely } from "kysely";
import type { MigrationProvider, MigrationResultSet } from "kysely/migration";
import { Migrator, NO_MIGRATIONS } from "kysely/migration";
import type { Database } from "./schema.ts";
import { initialSchema } from "./migrations/0001-initial-schema.ts";
import { freeToolSources } from "./migrations/0002-free-tool-sources.ts";
import { outreach } from "./migrations/0003-outreach.ts";
import { profileOffer } from "./migrations/0004-profile-offer.ts";

const migrations = {
  "0001-initial-schema": initialSchema,
  "0002-free-tool-sources": freeToolSources,
  "0003-outreach": outreach,
  "0004-profile-offer": profileOffer,
};

const migrationProvider: MigrationProvider = {
  getMigrations: () => Promise.resolve(migrations),
};

export class MigrationError extends Error {
  override name = "MigrationError";
}

function createMigrator(db: Kysely<Database>): Migrator {
  return new Migrator({ db, provider: migrationProvider });
}

function appliedNames({ error, results = [] }: MigrationResultSet): string[] {
  if (error !== undefined) {
    const failed = results.find((result) => result.status === "Error");
    throw new MigrationError(`Migration failed${failed ? `: ${failed.migrationName}` : ""}`, {
      cause: error,
    });
  }
  return results.map((result) => result.migrationName);
}

export async function migrateToLatest(db: Kysely<Database>): Promise<string[]> {
  return appliedNames(await createMigrator(db).migrateToLatest());
}

export async function migrateDownOne(db: Kysely<Database>): Promise<string[]> {
  return appliedNames(await createMigrator(db).migrateDown());
}

export async function rollBackAllMigrations(db: Kysely<Database>): Promise<string[]> {
  return appliedNames(await createMigrator(db).migrateTo(NO_MIGRATIONS));
}
