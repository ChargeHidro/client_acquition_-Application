import { fileURLToPath } from "node:url";
import type { LogLevel } from "@caa/logger";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import type { McpToolClient } from "./tool-gateway.ts";

const CLIENT_INFO = { name: "caa-worker", version: "0.1.0" };

export interface McpConnection {
  client: Client;
  tools: McpToolClient;
  close: () => Promise<void>;
}

interface McpServerLaunch {
  entryModule: string;
  logLevel: LogLevel;
  env?: Record<string, string>;
}

function toolClientOf(client: Client): McpToolClient {
  return {
    callTool: async (params, options) => {
      const result = await client.callTool(params, CallToolResultSchema, options);
      return {
        isError: result.isError === true,
        content: result.content,
        structuredContent: result.structuredContent,
      };
    },
  };
}

export async function connectMcpServer({
  entryModule,
  logLevel,
  env = {},
}: McpServerLaunch): Promise<McpConnection> {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(import.meta.resolve(entryModule))],
    env: { ...env, LOG_LEVEL: logLevel },
    stderr: "inherit",
  });
  const client = new Client(CLIENT_INFO);
  await client.connect(transport);
  return { client, tools: toolClientOf(client), close: () => client.close() };
}
