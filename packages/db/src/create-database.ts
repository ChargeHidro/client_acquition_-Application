import { CamelCasePlugin, Kysely, PostgresDialect } from "kysely";
import pg from "pg";
import type { Database } from "./schema.ts";

const MAX_POOL_CONNECTIONS = 10;

export function createDatabase(connectionString: string): Kysely<Database> {
  const pool = new pg.Pool({ connectionString, max: MAX_POOL_CONNECTIONS });
  return new Kysely<Database>({
    dialect: new PostgresDialect({ pool }),
    plugins: [new CamelCasePlugin()],
  });
}
