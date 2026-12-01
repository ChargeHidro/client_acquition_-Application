import type { Database } from "@caa/db";
import type { LogLevel } from "@caa/logger";
import { readApiKey } from "@caa/secrets";
import type { Kysely } from "kysely";
import type { McpConnection } from "../tools/mcp-connection.ts";
import {
  connectOpenStreetMap,
  connectSearch,
  findBusinessesTool,
  webSearchTool,
} from "../tools/search-tools.ts";
import type { DiscoveryTools } from "./search-discovery.ts";

interface DiscoveryToolOptions {
  db: Kysely<Database>;
  encryptionKey: Buffer;
  overpassUrl: string | null;
  logLevel: LogLevel;
}

async function closeAll(connections: (McpConnection | null)[]): Promise<void> {
  await Promise.all(
    connections.map((connection) => (connection === null ? Promise.resolve() : connection.close())),
  );
}

export function createDiscoveryToolOpener({
  db,
  encryptionKey,
  overpassUrl,
  logLevel,
}: DiscoveryToolOptions): () => Promise<DiscoveryTools> {
  return async () => {
    const tavilyKey = await readApiKey(db, encryptionKey, "tavily");
    const openStreetMap =
      overpassUrl === null ? null : await connectOpenStreetMap(logLevel, overpassUrl);
    let search: McpConnection | null = null;
    try {
      search = tavilyKey === null ? null : await connectSearch(logLevel, tavilyKey);
    } catch (error) {
      await closeAll([openStreetMap]);
      throw error;
    }
    return {
      webSearch: search === null ? null : webSearchTool(search.tools),
      findBusinesses: openStreetMap === null ? null : findBusinessesTool(openStreetMap.tools),
      close: () => closeAll([openStreetMap, search]),
    };
  };
}
