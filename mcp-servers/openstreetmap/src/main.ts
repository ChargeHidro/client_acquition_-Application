import { createLogger, logLevels } from "@caa/logger";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { createOverpassSearch } from "./overpass-client.ts";
import { createOpenStreetMapServer } from "./server.ts";

const USER_AGENT = "ClientAcquisitionAgent/0.1 (single-user business research tool)";

const { OVERPASS_URL, LOG_LEVEL } = z
  .object({
    OVERPASS_URL: z.url({ protocol: /^https?$/ }),
    LOG_LEVEL: z.enum(logLevels).default("info"),
  })
  .parse(process.env);
const logger = createLogger("openstreetmap", LOG_LEVEL, "stderr");

await createOpenStreetMapServer(
  createOverpassSearch({ userAgent: USER_AGENT, endpoint: OVERPASS_URL }),
).connect(new StdioServerTransport());
logger.info("OpenStreetMap MCP server ready on stdio");
