import type { LogLevel } from "@caa/logger";
import type { FindBusinessesInput, FindBusinessesResult } from "@caa/mcp-openstreetmap";
import {
  FIND_BUSINESSES_TOOL,
  findBusinessesInputSchema,
  findBusinessesResultSchema,
} from "@caa/mcp-openstreetmap";
import type { WebSearchInput, WebSearchResult } from "@caa/mcp-search";
import { WEB_SEARCH_TOOL, webSearchInputSchema, webSearchResultSchema } from "@caa/mcp-search";
import type { McpConnection } from "./mcp-connection.ts";
import { connectMcpServer } from "./mcp-connection.ts";
import type { McpToolClient, ToolDefinition } from "./tool-gateway.ts";

export const WEB_SEARCH = "search.web";
export const FIND_BUSINESSES = "osm.find_businesses";

const ONE_DAY_SECONDS = 24 * 60 * 60;
const ONE_WEEK_SECONDS = 7 * ONE_DAY_SECONDS;
const TAVILY_CREDITS_PER_BASIC_SEARCH = 1;

export function connectSearch(logLevel: LogLevel, tavilyApiKey: string): Promise<McpConnection> {
  return connectMcpServer({
    entryModule: "@caa/mcp-search/main",
    logLevel,
    env: { TAVILY_API_KEY: tavilyApiKey },
  });
}

export function connectOpenStreetMap(
  logLevel: LogLevel,
  overpassUrl: string,
): Promise<McpConnection> {
  return connectMcpServer({
    entryModule: "@caa/mcp-openstreetmap/main",
    logLevel,
    env: { OVERPASS_URL: overpassUrl },
  });
}

export function webSearchTool(
  client: McpToolClient,
): ToolDefinition<WebSearchInput, WebSearchResult> {
  return {
    name: WEB_SEARCH,
    client,
    mcpToolName: WEB_SEARCH_TOOL,
    source: "tavily",
    creditCost: TAVILY_CREDITS_PER_BASIC_SEARCH,
    inputSchema: webSearchInputSchema,
    outputSchema: webSearchResultSchema,
    cacheTtlSeconds: ONE_DAY_SECONDS,
    timeoutMs: 40_000,
  };
}

export function findBusinessesTool(
  client: McpToolClient,
): ToolDefinition<FindBusinessesInput, FindBusinessesResult> {
  return {
    name: FIND_BUSINESSES,
    client,
    mcpToolName: FIND_BUSINESSES_TOOL,
    source: "openstreetmap",
    creditCost: 0,
    inputSchema: findBusinessesInputSchema,
    outputSchema: findBusinessesResultSchema,
    cacheTtlSeconds: ONE_WEEK_SECONDS,
    timeoutMs: 150_000,
  };
}
