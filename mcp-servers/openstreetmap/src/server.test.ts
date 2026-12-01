import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it } from "vitest";
import type { FindBusinessesResult } from "./business-result.ts";
import {
  FIND_BUSINESSES_TOOL,
  OSM_ATTRIBUTION,
  findBusinessesResultSchema,
} from "./business-result.ts";
import type { FindBusinesses } from "./overpass-client.ts";
import { OverpassError } from "./overpass-client.ts";
import { createOpenStreetMapServer } from "./server.ts";

const answer: FindBusinessesResult = {
  area: "Gurugram",
  places: [
    { osmId: "node/1", name: "Northwind", website: "https://northwind.example/", address: null },
  ],
  attribution: OSM_ATTRIBUTION,
};

let client: Client | undefined;

async function connect(findBusinesses: FindBusinesses): Promise<Client> {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await createOpenStreetMapServer(findBusinesses).connect(serverTransport);
  client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(clientTransport);
  return client;
}

afterEach(async () => {
  await client?.close();
  client = undefined;
});

describe("OpenStreetMap MCP server", () => {
  it("offers one read-only tool that credits OpenStreetMap", async () => {
    const mcp = await connect(() => Promise.resolve(answer));

    const { tools } = await mcp.listTools();

    expect(tools.map((tool) => tool.name)).toEqual([FIND_BUSINESSES_TOOL]);
    expect(tools[0]?.annotations?.readOnlyHint).toBe(true);
    expect(tools[0]?.description).toContain("© OpenStreetMap contributors");
  });

  it("returns places as structured content", async () => {
    const mcp = await connect(() => Promise.resolve(answer));

    const result = await mcp.callTool({
      name: FIND_BUSINESSES_TOOL,
      arguments: { area: "Gurugram", kinds: ["factory"] },
    });

    expect(findBusinessesResultSchema.parse(result.structuredContent)).toEqual(answer);
  });

  it("refuses an area name that could change the query", async () => {
    const mcp = await connect(() => Promise.resolve(answer));

    const result = await mcp.callTool({
      name: FIND_BUSINESSES_TOOL,
      arguments: { area: 'x"];node(1);out;', kinds: ["factory"] },
    });

    expect(result.isError).toBe(true);
  });

  it("reports a busy server as a tool error", async () => {
    const mcp = await connect(() =>
      Promise.reject(new OverpassError("OpenStreetMap is busy right now. Try again in a minute.")),
    );

    const result = await mcp.callTool({
      name: FIND_BUSINESSES_TOOL,
      arguments: { area: "Gurugram", kinds: ["office"] },
    });

    expect(result.isError).toBe(true);
  });
});
