import type { Logger } from "@caa/logger";
import type { FindBusinessesInput, FindBusinessesResult } from "@caa/mcp-openstreetmap";
import type { WebSearchInput, WebSearchResult } from "@caa/mcp-search";
import type { CompanyCandidate } from "@caa/queue";
import { MAX_SEARCH_RESULTS } from "@caa/mcp-search";
import { ToolCallError } from "../tools/tool-errors.ts";
import type { ToolCallContext, ToolDefinition, ToolGateway } from "../tools/tool-gateway.ts";
import { FIND_BUSINESSES, WEB_SEARCH } from "../tools/search-tools.ts";
import {
  businessKindsFor,
  candidatesFromPlaces,
  candidatesFromSearch,
  osmAreaNames,
  searchQueries,
  uniqueNewCandidates,
} from "./discovery-plan.ts";
import type { CompanyDiscovery, DiscoveryRequest } from "./research-services.ts";
import { ResearchError } from "./research-services.ts";

const OSM_PLACES_PER_AREA = 100;
export const MIN_NEW_SEARCHES_PER_RUN = 3;
const COMPANIES_PER_SEARCH = 5;

export function newSearchLimit(companies: number): number {
  return Math.max(MIN_NEW_SEARCHES_PER_RUN, Math.ceil(companies / COMPANIES_PER_SEARCH));
}
const NO_SOURCE_MESSAGE =
  "No company search source is available. Add a Tavily key in Settings, then try again.";

export interface DiscoveryTools {
  webSearch: ToolDefinition<WebSearchInput, WebSearchResult> | null;
  findBusinesses: ToolDefinition<FindBusinessesInput, FindBusinessesResult> | null;
  close: () => Promise<void>;
}

interface SearchDiscoveryOptions {
  gateway: ToolGateway;
  openTools: () => Promise<DiscoveryTools>;
  logger: Logger;
}

interface Collected {
  candidates: CompanyCandidate[];
  problems: string[];
}

export function createSearchDiscovery({
  gateway,
  openTools,
  logger,
}: SearchDiscoveryOptions): CompanyDiscovery {
  async function fromOpenStreetMap(
    tool: DiscoveryTools["findBusinesses"],
    request: DiscoveryRequest,
    context: ToolCallContext,
    collected: Collected,
  ): Promise<void> {
    if (tool === null) return;
    const kinds = businessKindsFor(request.target);
    for (const area of osmAreaNames(request.target.area)) {
      try {
        const { output } = await gateway.call(
          tool,
          { area, kinds, limit: OSM_PLACES_PER_AREA },
          context,
        );
        collected.candidates.push(...candidatesFromPlaces(output.places, area));
      } catch (error) {
        if (!(error instanceof ToolCallError)) throw error;
        logger.warn({ err: error, area }, "OpenStreetMap search failed");
        collected.problems.push(error.message);
      }
    }
  }

  async function fromWebSearch(
    tool: DiscoveryTools["webSearch"],
    request: DiscoveryRequest,
    context: ToolCallContext,
    collected: Collected,
  ): Promise<void> {
    if (tool === null) return;
    let newSearches = 0;
    const searchLimit = newSearchLimit(request.limit);
    for (const query of searchQueries(request.target)) {
      const newSoFar = uniqueNewCandidates(collected.candidates, request.knownDomains);
      if (newSoFar.length >= request.limit || newSearches >= searchLimit) return;
      try {
        const { output, cached } = await gateway.call(
          tool,
          { query: query.text, maxResults: MAX_SEARCH_RESULTS, country: "india" },
          context,
        );
        if (!cached) newSearches += 1;
        collected.candidates.push(...candidatesFromSearch(output.results, query.place));
      } catch (error) {
        if (!(error instanceof ToolCallError)) throw error;
        newSearches += 1;
        logger.warn({ err: error, query: query.text }, "Web search failed");
        collected.problems.push(error.message);
      }
    }
  }

  return {
    discover: async (request) => {
      const tools = await openTools();
      try {
        if (tools.webSearch === null && tools.findBusinesses === null) {
          throw new ResearchError(NO_SOURCE_MESSAGE);
        }
        const context: ToolCallContext = {
          researchRunId: request.researchRunId,
          allowedTools: new Set([WEB_SEARCH, FIND_BUSINESSES]),
        };
        const collected: Collected = { candidates: [], problems: [] };
        await fromOpenStreetMap(tools.findBusinesses, request, context, collected);
        await fromWebSearch(tools.webSearch, request, context, collected);

        const candidates = uniqueNewCandidates(collected.candidates, request.knownDomains);
        const [firstProblem] = collected.problems;
        if (candidates.length === 0 && firstProblem !== undefined) {
          throw new ResearchError(`No companies could be found: ${firstProblem}`);
        }
        return candidates;
      } finally {
        await tools.close();
      }
    },
  };
}
