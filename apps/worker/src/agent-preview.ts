import { parseArgs } from "node:util";
import { createDatabase } from "@caa/db";
import { createLogger } from "@caa/logger";
import { classifyPriority, researchTargetSchema, totalScore } from "@caa/shared";
import { Redis } from "ioredis";
import { sql } from "kysely";
import { loadConfig } from "./config.ts";
import { siteAddressOf } from "./lib/domain.ts";
import { createLiveServices } from "./research/live-services.ts";
import { connectWebReader } from "./tools/web-reader.ts";

const PREVIEW_MINIMUM_PROJECT_LAKH = 2;
const PREVIEW_COMPANY_COUNT = 1;

const { values } = parseArgs({
  options: {
    website: { type: "string" },
    name: { type: "string" },
    industry: { type: "string" },
    area: { type: "string" },
    service: { type: "string", default: "custom-software" },
  },
});
const site = siteAddressOf(values.website ?? "");
if (site === null) throw new Error("Pass the company website with --website https://...");
const target = researchTargetSchema.parse({
  industry: values.industry,
  area: values.area,
  service: values.service,
  minimumProjectValueLakh: PREVIEW_MINIMUM_PROJECT_LAKH,
  companyCount: PREVIEW_COMPANY_COUNT,
});

const config = loadConfig(process.env);
const logger = createLogger("agent-preview", "info", "stderr");
const db = createDatabase(config.databaseUrl);
const redis = new Redis(config.redisUrl);
const webReader = await connectWebReader("warn");
const startedAt = new Date();

try {
  const services = createLiveServices({ config, db, redis, webReader: webReader.tools, logger });
  const company = await services.investigator.investigate({
    candidate: {
      name: values.name ?? site.domain,
      website: site.homepage,
      domain: site.domain,
      location: target.area,
    },
    target,
    researchRunId: null,
  });
  const usage = await db
    .selectFrom("toolCalls")
    .select(["provider", "tool", "outcome", sql<number>`sum(credits)::int`.as("credits")])
    .select(sql<number>`count(*)::int`.as("calls"))
    .where("createdAt", ">=", startedAt)
    .groupBy(["provider", "tool", "outcome"])
    .execute();
  const total = totalScore(company.score);
  const summary = {
    model: config.geminiModel,
    total,
    priority: classifyPriority(total),
    company,
    usage,
  };
  process.stdout.write(`${JSON.stringify(summary, null, 2)}
`);
} finally {
  await webReader.close();
  redis.disconnect();
  await db.destroy();
}
