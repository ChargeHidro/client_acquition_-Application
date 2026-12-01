import type { Database } from "@caa/db";
import { createDatabase, migrateToLatest } from "@caa/db";
import { clearAllTables, testDatabaseUrl } from "@caa/db/testing";
import { Redis } from "ioredis";
import type { Kysely } from "kysely";
import { afterAll, beforeAll, beforeEach } from "vitest";
import { z } from "zod";

export const { REDIS_URL } = z.object({ REDIS_URL: z.url() }).parse(process.env);

async function deleteKeys(redis: Redis, keyPrefix: string): Promise<void> {
  let cursor = "0";
  do {
    const [nextCursor, keys] = await redis.scan(cursor, "MATCH", `${keyPrefix}:*`, "COUNT", 200);
    if (keys.length > 0) await redis.del(...keys);
    cursor = nextCursor;
  } while (cursor !== "0");
}

export interface TestInfrastructure {
  db: Kysely<Database>;
  redis: Redis;
  keyPrefix: string;
}

export function useTestInfrastructure(keyPrefix: string): TestInfrastructure {
  const db = createDatabase(testDatabaseUrl());
  const redis = new Redis(REDIS_URL, { maxRetriesPerRequest: 1 });

  beforeAll(async () => {
    await migrateToLatest(db);
  });

  beforeEach(async () => {
    await clearAllTables(db);
    await deleteKeys(redis, keyPrefix);
  });

  afterAll(async () => {
    await deleteKeys(redis, keyPrefix);
    redis.disconnect();
    await db.destroy();
  });

  return { db, redis, keyPrefix };
}
