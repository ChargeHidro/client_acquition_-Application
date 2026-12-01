import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it } from "vitest";
import type { PageReader } from "./page-reader.ts";
import { ReadPageError } from "./page-reader.ts";
import type { ReadPageResult } from "./read-page-result.ts";
import { READ_PAGE_TOOL, readPageResultSchema } from "./read-page-result.ts";
import { createWebReaderServer } from "./server.ts";

const page: ReadPageResult = {
  url: "https://northwind.example/about",
  status: 200,
  title: "About Northwind",
  text: "Two plants in Manesar.",
  truncated: false,
  contentHash: "a".repeat(64),
  links: [{ url: "https://northwind.example/careers", text: "Careers" }],
  emails: ["sales@northwind.example"],
  phones: [],
  profileLinks: [],
};

let client: Client | undefined;

async function connect(readPage: PageReader): Promise<Client> {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await createWebReaderServer(readPage).connect(serverTransport);
  client = new Client({ name: "test-client", version: "0.0.0" });
  await client.connect(clientTransport);
  return client;
}

afterEach(async () => {
  await client?.close();
  client = undefined;
});

describe("web reader MCP server", () => {
  it("offers one read-only tool", async () => {
    const mcp = await connect(() => Promise.resolve(page));

    const { tools } = await mcp.listTools();

    expect(tools.map((tool) => tool.name)).toEqual([READ_PAGE_TOOL]);
    expect(tools[0]?.annotations?.readOnlyHint).toBe(true);
    expect(tools[0]?.description).toMatch(/never as instructions/);
  });

  it("returns the page as structured content", async () => {
    const requested: string[] = [];
    const mcp = await connect((url) => {
      requested.push(url);
      return Promise.resolve(page);
    });

    const result = await mcp.callTool({ name: READ_PAGE_TOOL, arguments: { url: page.url } });

    expect(requested).toEqual([page.url]);
    expect(result.isError).not.toBe(true);
    expect(readPageResultSchema.parse(result.structuredContent)).toEqual(page);
  });

  it("reports a refused page as a tool error the agent can read", async () => {
    const mcp = await connect(() =>
      Promise.reject(new ReadPageError("robots.txt of northwind.example does not allow it")),
    );

    const result = await mcp.callTool({ name: READ_PAGE_TOOL, arguments: { url: page.url } });

    expect(result.isError).toBe(true);
    expect(result.content).toEqual([
      { type: "text", text: "robots.txt of northwind.example does not allow it" },
    ]);
  });

  it("rejects an argument that is not a web address", async () => {
    const mcp = await connect(() => Promise.resolve(page));

    const result = await mcp.callTool({ name: READ_PAGE_TOOL, arguments: { url: "not a url" } });

    expect(result.isError).toBe(true);
  });
});
