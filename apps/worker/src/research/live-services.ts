import type { Database } from "@caa/db";
import type { Logger } from "@caa/logger";
import type { Redis } from "ioredis";
import type { Kysely } from "kysely";
import type { WorkerConfig } from "../config.ts";
import { geminiProvider } from "../llm/gemini.ts";
import type { LlmAccess } from "../llm/language-model.ts";
import { createLlmAccess } from "../llm/language-model.ts";
import { createRequestPacer } from "../llm/request-pacer.ts";
import { createCreditGuard } from "../tools/credit-guard.ts";
import type { McpToolClient } from "../tools/tool-gateway.ts";
import { createToolGateway } from "../tools/tool-gateway.ts";
import { readPageTool } from "../tools/web-reader.ts";
import { createDiscoveryToolOpener } from "./discovery-tools.ts";
import { createAgentInvestigator } from "./investigation/agent-investigator.ts";
import type { CompanyAgent } from "./investigation/company-agent.ts";
import { createCompanyAgent } from "./investigation/company-agent.ts";
import type { ResearchServices } from "./research-services.ts";
import { createSearchDiscovery } from "./search-discovery.ts";

interface LiveServicesOptions {
  config: WorkerConfig;
  db: Kysely<Database>;
  redis: Redis;
  webReader: McpToolClient;
  logger: Logger;
}

export interface LiveServices extends ResearchServices {
  agent: CompanyAgent;
  llm: LlmAccess;
}

export function createLiveServices({
  config,
  db,
  redis,
  webReader,
  logger,
}: LiveServicesOptions): LiveServices {
  const keyPrefix = config.redisKeyPrefix;
  const creditGuard = createCreditGuard({ db, redis, keyPrefix });
  const gateway = createToolGateway({ db, redis, keyPrefix, creditGuard, logger });
  const llm = createLlmAccess({
    db,
    encryptionKey: config.encryptionKey,
    llm: geminiProvider(config.geminiModel),
    creditGuard,
    pacer: createRequestPacer({ requestsPerMinute: config.geminiRequestsPerMinute }),
  });
  const agent = createCompanyAgent({ gateway, readPage: readPageTool(webReader), llm, logger });
  return {
    agent,
    llm,
    discovery: createSearchDiscovery({
      gateway,
      openTools: createDiscoveryToolOpener({
        db,
        encryptionKey: config.encryptionKey,
        overpassUrl: config.overpassUrl,
        logLevel: config.logLevel,
      }),
      logger,
    }),
    investigator: createAgentInvestigator({ db, agent }),
  };
}
