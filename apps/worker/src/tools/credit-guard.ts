import type { Database } from "@caa/db";
import type { Provider } from "@caa/shared";
import { providerMonthlyLimits } from "@caa/shared";
import type { Redis } from "ioredis";
import type { Kysely } from "kysely";
import { sql } from "kysely";

const COUNTER_TTL_SECONDS = 40 * 24 * 60 * 60;

export interface CreditGuard {
  reserve: (provider: Provider, credits: number) => Promise<boolean>;
  refund: (provider: Provider, credits: number) => Promise<void>;
}

interface CreditGuardOptions {
  db: Kysely<Database>;
  redis: Redis;
  keyPrefix: string;
  monthlyLimits?: Record<Provider, number>;
  now?: () => Date;
}

function defaultLimits(): Record<Provider, number> {
  return {
    gemini: providerMonthlyLimits.gemini.monthlyLimit,
    "google-places": providerMonthlyLimits["google-places"].monthlyLimit,
    tavily: providerMonthlyLimits.tavily.monthlyLimit,
    hunter: providerMonthlyLimits.hunter.monthlyLimit,
  };
}

function monthStart(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function monthLabel(date: Date): string {
  return monthStart(date).toISOString().slice(0, 7);
}

async function creditsUsedSince(
  db: Kysely<Database>,
  provider: Provider,
  since: Date,
): Promise<number> {
  const row = await db
    .selectFrom("toolCalls")
    .select(sql<number>`coalesce(sum(credits), 0)::int`.as("used"))
    .where("provider", "=", provider)
    .where("createdAt", ">=", since)
    .executeTakeFirstOrThrow();
  return row.used;
}

export function createCreditGuard({
  db,
  redis,
  keyPrefix,
  monthlyLimits = defaultLimits(),
  now = () => new Date(),
}: CreditGuardOptions): CreditGuard {
  function counterKey(provider: Provider): string {
    return `${keyPrefix}:credits:${provider}:${monthLabel(now())}`;
  }

  async function ensureCounter(provider: Provider): Promise<string> {
    const key = counterKey(provider);
    if ((await redis.exists(key)) === 0) {
      const used = await creditsUsedSince(db, provider, monthStart(now()));
      await redis.set(key, used, "EX", COUNTER_TTL_SECONDS, "NX");
    }
    return key;
  }

  return {
    reserve: async (provider, credits) => {
      const key = await ensureCounter(provider);
      const total = await redis.incrby(key, credits);
      if (total <= monthlyLimits[provider]) return true;
      await redis.decrby(key, credits);
      return false;
    },
    refund: async (provider, credits) => {
      await redis.decrby(counterKey(provider), credits);
    },
  };
}
