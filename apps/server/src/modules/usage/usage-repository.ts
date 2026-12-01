import type { Database } from "@caa/db";
import type { ProviderUsage } from "@caa/shared";
import { providerMonthlyLimits, providers } from "@caa/shared";
import type { Kysely } from "kysely";
import { sql } from "kysely";

export async function listProviderUsage(db: Kysely<Database>): Promise<ProviderUsage[]> {
  const rows = await db
    .selectFrom("toolCalls")
    .select(["provider", sql<number>`coalesce(sum(credits), 0)::int`.as("used")])
    .where("createdAt", ">=", sql<Date>`date_trunc('month', now())`)
    .groupBy("provider")
    .execute();
  const usedByProvider = new Map(rows.map((row) => [row.provider, row.used]));

  return providers.map((provider) => ({
    provider,
    used: usedByProvider.get(provider) ?? 0,
    ...providerMonthlyLimits[provider],
  }));
}
