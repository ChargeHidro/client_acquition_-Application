import { createDatabase, migrateToLatest } from "@caa/db";
import { clearAllTables, testDatabaseUrl } from "@caa/db/testing";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { deleteApiKey, listApiKeyStatuses, readApiKey, saveApiKey } from "./api-key-repository.ts";
import { generateEncryptionKey, parseEncryptionKey } from "./encryption.ts";

const db = createDatabase(testDatabaseUrl());
const encryptionKey = parseEncryptionKey(generateEncryptionKey());

describe("api key repository", () => {
  beforeAll(async () => {
    await migrateToLatest(db);
  });

  beforeEach(async () => {
    await clearAllTables(db);
  });

  afterAll(async () => {
    await db.destroy();
  });

  it("lists every provider as not connected at first", async () => {
    const statuses = await listApiKeyStatuses(db);

    expect(statuses.map((status) => [status.provider, status.connected])).toEqual([
      ["gemini", false],
      ["google-places", false],
      ["tavily", false],
      ["hunter", false],
    ]);
  });

  it("stores a key encrypted and reads it back", async () => {
    await saveApiKey(db, encryptionKey, "tavily", "tvly-secret-value");

    const stored = await db.selectFrom("apiKeys").select("ciphertext").executeTakeFirstOrThrow();

    expect(stored.ciphertext.toString("utf8")).not.toContain("tvly-secret-value");
    expect(await readApiKey(db, encryptionKey, "tavily")).toBe("tvly-secret-value");
    expect(await readApiKey(db, encryptionKey, "hunter")).toBeNull();
  });

  it("replaces an existing key", async () => {
    await saveApiKey(db, encryptionKey, "tavily", "tvly-first-value");
    await saveApiKey(db, encryptionKey, "tavily", "tvly-second-value");

    expect(await readApiKey(db, encryptionKey, "tavily")).toBe("tvly-second-value");
    expect(await db.selectFrom("apiKeys").selectAll().execute()).toHaveLength(1);
  });

  it("removes a key", async () => {
    await saveApiKey(db, encryptionKey, "hunter", "hunter-secret-value");
    await deleteApiKey(db, "hunter");

    const hunter = (await listApiKeyStatuses(db)).find((status) => status.provider === "hunter");

    expect(hunter).toEqual({ provider: "hunter", connected: false, updatedAt: null });
  });
});
