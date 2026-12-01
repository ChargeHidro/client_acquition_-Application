import type { Database } from "@caa/db";
import type { ApiKeyStatus, Provider } from "@caa/shared";
import { providers } from "@caa/shared";
import type { Kysely } from "kysely";
import { sql } from "kysely";
import { decryptSecret, encryptSecret } from "./encryption.ts";

export async function listApiKeyStatuses(db: Kysely<Database>): Promise<ApiKeyStatus[]> {
  const rows = await db.selectFrom("apiKeys").select(["provider", "updatedAt"]).execute();
  const updatedAtByProvider = new Map(rows.map((row) => [row.provider, row.updatedAt]));
  return providers.map((provider) => {
    const updatedAt = updatedAtByProvider.get(provider);
    return {
      provider,
      connected: updatedAt !== undefined,
      updatedAt: updatedAt?.toISOString() ?? null,
    };
  });
}

export async function saveApiKey(
  db: Kysely<Database>,
  encryptionKey: Buffer,
  provider: Provider,
  apiKey: string,
): Promise<void> {
  const secret = encryptSecret(apiKey, encryptionKey, provider);
  await db
    .insertInto("apiKeys")
    .values({ provider, ...secret })
    .onConflict((conflict) =>
      conflict.column("provider").doUpdateSet({ ...secret, updatedAt: sql<Date>`now()` }),
    )
    .execute();
}

export async function deleteApiKey(db: Kysely<Database>, provider: Provider): Promise<void> {
  await db.deleteFrom("apiKeys").where("provider", "=", provider).execute();
}

export async function readApiKey(
  db: Kysely<Database>,
  encryptionKey: Buffer,
  provider: Provider,
): Promise<string | null> {
  const row = await db
    .selectFrom("apiKeys")
    .select(["ciphertext", "iv", "authTag"])
    .where("provider", "=", provider)
    .executeTakeFirst();
  return row ? decryptSecret(row, encryptionKey, provider) : null;
}
