import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it } from "vitest";
import type { WebSearchInput, WebSearchResult } from "./search-result.ts";
import { WEB_SEARCH_TOOL, webSearchResultSchema } from "./search-result.ts";
import { createSearchServer } from "./server.ts";
import type { WebSearch } from "./tavily-client.ts";
import { TavilyError } from "./tavily-client.ts";

const answer: WebSearchResult = {
  query: "auto parts Gurugram",
  results: [
    { title: "Northwind", url: "https://northwind.example/", content: "Parts", score: 0.8 },
  ],
};

let client: Client | undefined;

async function connect(search: WebSearch): Promise<Client> {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await createSearchServer(search).connect(serverTransport);
  client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(clientTransport);
  return client;
}

afterEach(async () => {
  await client?.close();
  client = undefined;
});

describe("search MCP server", () => {
  it("offers one read-only search tool", async () => {
    const mcp = await connect(() => Promise.resolve(answer));

    const { tools } = await mcp.listTools();

    expect(tools.map((tool) => tool.name)).toEqual([WEB_SEARCH_TOOL]);
    expect(tools[0]?.annotations?.readOnlyHint).toBe(true);
  });

  it("applies defaults and returns structured results", async () => {
    const received: WebSearchInput[] = [];
    const mcp = await connect((input) => {
      received.push(input);
      return Promise.resolve(answer);
    });

    const result = await mcp.callTool({
      name: WEB_SEARCH_TOOL,
      arguments: { query: "auto parts Gurugram" },
    });

    expect(received).toEqual([
      { query: "auto parts Gurugram", maxResults: 10, excludeDomains: [] },
    ]);
    expect(webSearchResultSchema.parse(result.structuredContent)).toEqual(answer);
  });

  it("refuses more than 20 results", async () => {
    const mcp = await connect(() => Promise.resolve(answer));

    const result = await mcp.callTool({
      name: WEB_SEARCH_TOOL,
      arguments: { query: "auto parts", maxResults: 50 },
    });

    expect(result.isError).toBe(true);
  });

  it("reports Tavily problems as tool errors", async () => {
    const mcp = await connect(() =>
      Promise.reject(new TavilyError("The Tavily plan limit is reached for this month.")),
    );

    const result = await mcp.callTool({ name: WEB_SEARCH_TOOL, arguments: { query: "x y" } });

    expect(result.isError).toBe(true);
    expect(result.content).toEqual([
      { type: "text", text: "The Tavily plan limit is reached for this month." },
    ]);
  });
});
