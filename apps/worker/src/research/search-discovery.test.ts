import { createLogger } from "@caa/logger";
import type { ResearchTarget } from "@caa/shared";
import { describe, expect, it } from "vitest";
import { useTestInfrastructure } from "../test/infrastructure.ts";
import { createCreditGuard } from "../tools/credit-guard.ts";
import { findBusinessesTool, webSearchTool } from "../tools/search-tools.ts";
import type { McpToolClient, McpToolResult } from "../tools/tool-gateway.ts";
import { createToolGateway } from "../tools/tool-gateway.ts";
import { ResearchError } from "./research-services.ts";
import type { DiscoveryTools } from "./search-discovery.ts";
import {
  MIN_NEW_SEARCHES_PER_RUN,
  createSearchDiscovery,
  newSearchLimit,
} from "./search-discovery.ts";

const infrastructure = useTestInfrastructure("caa-test-discovery");

const target: ResearchTarget = {
  industry: "Auto components",
  area: "Gurugram",
  service: "erp-crm",
  minimumProjectValueLakh: 5,
  companyCount: 3,
};

function fakeClient(answer: (args: Record<string, unknown>) => McpToolResult) {
  const calls: Record<string, unknown>[] = [];
  const client: McpToolClient = {
    callTool: ({ arguments: args }) => {
      calls.push(args);
      return Promise.resolve(answer(args));
    },
  };
  return { client, calls };
}

function searchAnswer(urls: string[]): McpToolResult {
  return {
    structuredContent: {
      query: "q",
      results: urls.map((url) => ({ title: "", url, content: "", score: 0.5 })),
    },
  };
}

function placesAnswer(websites: string[]): McpToolResult {
  return {
    structuredContent: {
      area: "Gurugram",
      places: websites.map((website, index) => ({
        osmId: `node/${String(index)}`,
        name: `Place ${String(index)}`,
        website,
        address: null,
      })),
      attribution: "© OpenStreetMap contributors (ODbL)",
    },
  };
}

function discoveryWith(tools: Omit<DiscoveryTools, "close">) {
  let closed = 0;
  const discovery = createSearchDiscovery({
    gateway: createToolGateway({
      ...infrastructure,
      creditGuard: createCreditGuard(infrastructure),
      logger: createLogger("test", "silent"),
      retryDelayMs: 1,
    }),
    openTools: () =>
      Promise.resolve({
        ...tools,
        close: () => {
          closed += 1;
          return Promise.resolve();
        },
      }),
    logger: createLogger("test", "silent"),
  });
  return { discovery, closedCount: () => closed };
}

const request = { researchRunId: null, target, limit: 3, knownDomains: new Set<string>() };

describe("search discovery", () => {
  it("combines map places and web results into new company candidates", async () => {
    const osm = fakeClient(() => placesAnswer(["https://alpha.example"]));
    const search = fakeClient(() =>
      searchAnswer(["https://www.beta.example/about", "https://alpha.example/contact"]),
    );
    const { discovery, closedCount } = discoveryWith({
      findBusinesses: findBusinessesTool(osm.client),
      webSearch: webSearchTool(search.client),
    });

    const candidates = await discovery.discover(request);

    expect(candidates.map((candidate) => candidate.domain)).toEqual([
      "alpha.example",
      "beta.example",
    ]);
    expect(osm.calls).toEqual([{ area: "Gurugram", kinds: ["factory", "office"], limit: 100 }]);
    expect(search.calls[0]).toMatchObject({ maxResults: 20, country: "india" });
    expect(search.calls[0]?.excludeDomains).toEqual([]);
    expect(closedCount()).toBe(1);
  });

  it("stops searching once it has enough new companies, saving credits", async () => {
    const search = fakeClient(() =>
      searchAnswer(["https://a.example", "https://b.example", "https://c.example"]),
    );
    const { discovery } = discoveryWith({
      findBusinesses: null,
      webSearch: webSearchTool(search.client),
    });

    await discovery.discover(request);

    expect(search.calls).toHaveLength(1);
    const tavilyCalls = await infrastructure.db
      .selectFrom("toolCalls")
      .select(["provider", "credits"])
      .execute();
    expect(tavilyCalls).toEqual([{ provider: "tavily", credits: 1 }]);
  });

  it("makes at most 3 new searches per run, moving past cached ones for free", async () => {
    const search = fakeClient(() => searchAnswer(["https://known.example"]));
    const { discovery } = discoveryWith({
      findBusinesses: null,
      webSearch: webSearchTool(search.client),
    });
    const known = { ...request, knownDomains: new Set(["known.example"]) };

    await discovery.discover(known);
    await discovery.discover(known);

    const queries = search.calls.map((call) => call.query);
    expect(queries).toHaveLength(2 * MIN_NEW_SEARCHES_PER_RUN);
    expect(new Set(queries).size).toBe(queries.length);
  });

  it("filters directories and job sites out of the results itself", async () => {
    const search = fakeClient(() =>
      searchAnswer([
        "https://www.indiamart.com/satyam/aboutus.html",
        "https://www.justdial.com/Gurgaon/auto-parts",
        "https://tavily.com/knowledge/company/1",
        "https://www.satyamauto.in/",
      ]),
    );
    const { discovery } = discoveryWith({
      findBusinesses: null,
      webSearch: webSearchTool(search.client),
    });

    const candidates = await discovery.discover({ ...request, limit: 1 });

    expect(candidates.map((candidate) => candidate.domain)).toEqual(["satyamauto.in"]);
  });

  it("allows one new search per five companies in bigger runs", () => {
    expect(newSearchLimit(5)).toBe(MIN_NEW_SEARCHES_PER_RUN);
    expect(newSearchLimit(50)).toBe(10);
  });

  it("labels each company with the city it was searched in", async () => {
    const search = fakeClient((args) =>
      searchAnswer([
        `https://${String(args.query).split(" ").at(-1)?.toLowerCase() ?? "x"}.example`,
      ]),
    );
    const { discovery } = discoveryWith({
      findBusinesses: null,
      webSearch: webSearchTool(search.client),
    });

    const candidates = await discovery.discover({
      ...request,
      target: { ...target, area: "All India" },
      limit: 2,
    });

    expect(candidates.map((candidate) => candidate.location)).toEqual(["Pune", "Chennai"]);
  });

  it("skips companies that are already known", async () => {
    const search = fakeClient(() =>
      searchAnswer(["https://known.example", "https://fresh.example"]),
    );
    const { discovery } = discoveryWith({
      findBusinesses: null,
      webSearch: webSearchTool(search.client),
    });

    const candidates = await discovery.discover({
      ...request,
      knownDomains: new Set(["known.example"]),
    });

    expect(candidates.map((candidate) => candidate.domain)).toEqual(["fresh.example"]);
  });

  it("carries on with web search when the map server is busy", async () => {
    const osm = fakeClient(() => ({
      isError: true,
      content: [{ type: "text", text: "OpenStreetMap is busy right now." }],
    }));
    const search = fakeClient(() => searchAnswer(["https://beta.example"]));
    const { discovery } = discoveryWith({
      findBusinesses: findBusinessesTool(osm.client),
      webSearch: webSearchTool(search.client),
    });

    const candidates = await discovery.discover(request);

    expect(candidates.map((candidate) => candidate.domain)).toEqual(["beta.example"]);
  });

  it("explains why nothing was found when every source failed", async () => {
    const search = fakeClient(() => ({
      isError: true,
      content: [
        { type: "text", text: "Tavily rejected the API key. Check the Tavily key in Settings." },
      ],
    }));
    const { discovery, closedCount } = discoveryWith({
      findBusinesses: null,
      webSearch: webSearchTool(search.client),
    });

    await expect(discovery.discover(request)).rejects.toEqual(
      new ResearchError(
        "No companies could be found: Tavily rejected the API key. Check the Tavily key in Settings.",
      ),
    );
    expect(closedCount()).toBe(1);
  });

  it("asks for a Tavily key when no source is available", async () => {
    const { discovery } = discoveryWith({ findBusinesses: null, webSearch: null });

    await expect(discovery.discover(request)).rejects.toThrow("Add a Tavily key in Settings");
  });
});
