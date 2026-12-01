import { createDatabase } from "@caa/db";
import { createLogger } from "@caa/logger";
import { Redis } from "ioredis";
import { loadConfig } from "./config.ts";
import { siteAddressOf } from "./lib/domain.ts";
import { channelsFrom } from "./research/investigation/contact-channels.ts";
import { pickPages } from "./research/investigation/page-picker.ts";
import { createSiteReader } from "./research/investigation/site-reader.ts";
import { ResearchError } from "./research/research-services.ts";
import { createCreditGuard } from "./tools/credit-guard.ts";
import { ToolCallError } from "./tools/tool-errors.ts";
import { createToolGateway } from "./tools/tool-gateway.ts";
import { connectWebReader, readPageTool } from "./tools/web-reader.ts";

const PAGES_TO_PICK = 5;
const MAX_PAGES = PAGES_TO_PICK + 1;

const config = loadConfig(process.env);
const logger = createLogger("channels-backfill", "warn", "stderr");
const db = createDatabase(config.databaseUrl);
const redis = new Redis(config.redisUrl);
const webReader = await connectWebReader("warn");

try {
  const gateway = createToolGateway({
    db,
    redis,
    keyPrefix: config.redisKeyPrefix,
    creditGuard: createCreditGuard({ db, redis, keyPrefix: config.redisKeyPrefix }),
    logger,
  });
  const companies = await db
    .selectFrom("companies")
    .select(["id", "name", "website"])
    .where((eb) =>
      eb.not(
        eb.exists(
          eb
            .selectFrom("companyChannels")
            .select("companyChannels.id")
            .whereRef("companyChannels.companyId", "=", "companies.id"),
        ),
      ),
    )
    .execute();

  for (const company of companies) {
    const site = siteAddressOf(company.website);
    if (site === null) continue;
    const reader = createSiteReader({
      gateway,
      readPage: readPageTool(webReader.tools),
      domain: site.domain,
      researchRunId: null,
      maxPages: MAX_PAGES,
    });
    try {
      const homepage = await reader.readHomepage(site.homepage);
      await reader.readPages(pickPages(homepage.links, site.homepage, site.domain, PAGES_TO_PICK));
    } catch (error) {
      if (!(error instanceof ResearchError || error instanceof ToolCallError)) throw error;
      process.stdout.write(`${company.name}: skipped (${error.message})\n`);
      continue;
    }
    const channels = channelsFrom(reader.pagesRead());
    if (channels.length > 0) {
      await db
        .insertInto("companyChannels")
        .values(channels.map((channel) => ({ ...channel, companyId: company.id })))
        .onConflict((conflict) => conflict.columns(["companyId", "kind", "value"]).doNothing())
        .execute();
    }
    const kinds = channels.map((channel) => channel.kind).join(", ") || "nothing published";
    process.stdout.write(`${company.name}: ${kinds}\n`);
  }
} finally {
  await webReader.close();
  redis.disconnect();
  await db.destroy();
}
