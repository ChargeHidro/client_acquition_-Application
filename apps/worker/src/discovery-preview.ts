import { parseArgs } from "node:util";
import { createDatabase } from "@caa/db";
import { createLogger } from "@caa/logger";
import { researchTargetSchema } from "@caa/shared";
import { Redis } from "ioredis";
import { sql } from "kysely";
import { loadConfig } from "./config.ts";
import { createDiscoveryToolOpener } from "./research/discovery-tools.ts";
import { knownDomains } from "./research/run-repository.ts";
import { createSearchDiscovery } from "./research/search-discovery.ts";
import { createCreditGuard } from "./tools/credit-guard.ts";
import { createToolGateway } from "./tools/tool-gateway.ts";

const PREVIEW_MINIMUM_PROJECT_LAKH = 2;

const { values } = parseArgs({
  options: {
    industry: { type: "string" },
    area: { type: "string" },
    service: { type: "string", default: "custom-software" },
    count: { type: "string", default: "10" },
  },
});
const target = researchTargetSchema.parse({
  industry: values.industry,
  area: values.area,
  service: values.service,
  minimumProjectValueLakh: PREVIEW_MINIMUM_PROJECT_LAKH,
  companyCount: Number(values.count),
});

const config = loadConfig(process.env);
const logger = createLogger("discovery-preview", "warn", "stderr");
const db = createDatabase(config.databaseUrl);
const redis = new Redis(config.redisUrl);
const startedAt = new Date();

try {
  const discovery = createSearchDiscovery({
    gateway: createToolGateway({
      db,
      redis,
      keyPrefix: config.redisKeyPrefix,
      creditGuard: createCreditGuard({ db, redis, keyPrefix: config.redisKeyPrefix }),
      logger,
    }),
    openTools: createDiscoveryToolOpener({
      db,
      encryptionKey: config.encryptionKey,
      overpassUrl: config.overpassUrl,
      logLevel: "warn",
    }),
    logger,
  });
  const candidates = await discovery.discover({
    researchRunId: null,
    target,
    limit: target.companyCount,
    knownDomains: await knownDomains(db),
  });
  const usage = await db
    .selectFrom("toolCalls")
    .select(["provider", "outcome", sql<number>`sum(credits)::int`.as("credits")])
    .select(sql<number>`count(*)::int`.as("calls"))
    .where("createdAt", ">=", startedAt)
    .groupBy(["provider", "outcome"])
    .execute();

  const lines = candidates.map(
    (candidate, index) =>
      `${String(index + 1).padStart(2)}. ${candidate.name}\n    ${candidate.website}  (${candidate.location})`,
  );
  process.stdout.write(
    [
      `Found ${String(candidates.length)} new companies for ${target.industry} in ${target.area}:`,
      ...lines,
      "",
      "Tool calls:",
      ...usage.map(
        (row) =>
          `  ${row.provider} ${row.outcome}: ${String(row.calls)} call(s), ${String(row.credits)} credit(s)`,
      ),
      "",
    ].join("\n"),
  );
} finally {
  redis.disconnect();
  await db.destroy();
}
