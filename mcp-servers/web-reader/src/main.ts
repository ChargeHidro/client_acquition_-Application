import { createLogger, logLevels } from "@caa/logger";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { createPageReader } from "./page-reader.ts";
import { createRobotsPolicy } from "./robots.ts";
import { createSafeFetcher } from "./safe-fetch.ts";
import { createWebReaderServer } from "./server.ts";

const USER_AGENT = "ClientAcquisitionAgent/0.1 (website research; respects robots.txt)";
const PAGE_LIMITS = { timeoutMs: 15_000, maxBytes: 2_000_000, maxRedirects: 5 };
const ROBOTS_LIMITS = { timeoutMs: 10_000, maxBytes: 500_000, maxRedirects: 5 };

const { LOG_LEVEL } = z.object({ LOG_LEVEL: z.enum(logLevels).default("info") }).parse(process.env);
const logger = createLogger("web-reader", LOG_LEVEL, "stderr");

const readPage = createPageReader({
  fetcher: createSafeFetcher({ ...PAGE_LIMITS, userAgent: USER_AGENT }),
  robots: createRobotsPolicy({
    fetcher: createSafeFetcher({ ...ROBOTS_LIMITS, userAgent: USER_AGENT }),
    userAgent: USER_AGENT,
  }),
});

await createWebReaderServer(readPage).connect(new StdioServerTransport());
logger.info("Web reader MCP server ready on stdio");
