import { createLogger, logLevels } from "@caa/logger";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { createSearchServer } from "./server.ts";
import { createTavilySearch } from "./tavily-client.ts";

const { TAVILY_API_KEY, LOG_LEVEL } = z
  .object({
    TAVILY_API_KEY: z.string().min(10),
    LOG_LEVEL: z.enum(logLevels).default("info"),
  })
  .parse(process.env);
const logger = createLogger("search", LOG_LEVEL, "stderr");

await createSearchServer(createTavilySearch({ apiKey: TAVILY_API_KEY })).connect(
  new StdioServerTransport(),
);
logger.info("Search MCP server ready on stdio");
