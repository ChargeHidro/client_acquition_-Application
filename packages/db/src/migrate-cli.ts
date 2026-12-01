import { createLogger } from "@caa/logger";
import { z } from "zod";
import { createDatabase } from "./create-database.ts";
import { migrateDownOne, migrateToLatest } from "./migrator.ts";

const commandSchema = z.enum(["up", "down"]);
const envSchema = z.object({ DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }) });

const logger = createLogger("migrate");
const command = commandSchema.parse(process.argv[2] ?? "up");
const { DATABASE_URL } = envSchema.parse(process.env);
const db = createDatabase(DATABASE_URL);

try {
  const applied = command === "up" ? await migrateToLatest(db) : await migrateDownOne(db);
  logger.info({ command, migrations: applied }, "Migrations finished");
} catch (error) {
  logger.error({ err: error }, "Migrations failed");
  process.exitCode = 1;
} finally {
  await db.destroy();
}
