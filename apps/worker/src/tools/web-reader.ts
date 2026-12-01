import type { LogLevel } from "@caa/logger";
import type { ReadPageResult } from "@caa/mcp-web-reader";
import { READ_PAGE_TOOL, readPageResultSchema } from "@caa/mcp-web-reader";
import { z } from "zod";
import type { McpConnection } from "./mcp-connection.ts";
import { connectMcpServer } from "./mcp-connection.ts";
import type { McpToolClient, ToolDefinition } from "./tool-gateway.ts";

export const READ_PAGE = "web.read_page";

const ONE_DAY_SECONDS = 24 * 60 * 60;
const READ_PAGE_TIMEOUT_MS = 45_000;
const WEB_READER_ENTRY = "@caa/mcp-web-reader/main";

const readPageInputSchema = z.object({ url: z.url() });

export type ReadPageInput = z.infer<typeof readPageInputSchema>;

export function connectWebReader(logLevel: LogLevel): Promise<McpConnection> {
  return connectMcpServer({ entryModule: WEB_READER_ENTRY, logLevel });
}

export function readPageTool(client: McpToolClient): ToolDefinition<ReadPageInput, ReadPageResult> {
  return {
    name: READ_PAGE,
    client,
    mcpToolName: READ_PAGE_TOOL,
    source: "web-reader",
    creditCost: 0,
    inputSchema: readPageInputSchema,
    outputSchema: readPageResultSchema,
    cacheTtlSeconds: ONE_DAY_SECONDS,
    timeoutMs: READ_PAGE_TIMEOUT_MS,
    capture: (page) => ({ url: page.url, contentHash: page.contentHash, content: page.text }),
  };
}
