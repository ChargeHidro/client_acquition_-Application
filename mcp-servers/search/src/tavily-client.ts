import { z } from "zod";
import type { WebSearchInput, WebSearchResult } from "./search-result.ts";

const TAVILY_SEARCH_URL = "https://api.tavily.com/search";
const DEFAULT_TIMEOUT_MS = 30_000;

const tavilyResponseSchema = z.object({
  query: z.string(),
  results: z.array(
    z.object({
      title: z.string().nullish(),
      url: z.string(),
      content: z.string().nullish(),
      score: z.number().nullish(),
    }),
  ),
});

const failureMessages: Record<number, string> = {
  400: "Tavily did not accept this search",
  401: "Tavily rejected the API key. Check the Tavily key in Settings.",
  422: "Tavily did not accept this search",
  429: "Tavily is receiving too many requests. Try again shortly.",
  432: "The Tavily plan limit is reached for this month.",
  433: "The Tavily pay-as-you-go limit is reached.",
};

export class TavilyError extends Error {
  override name = "TavilyError";
}

type FetchFunction = (url: string, init: RequestInit) => Promise<Response>;

interface TavilyClientOptions {
  apiKey: string;
  fetchFunction?: FetchFunction;
  timeoutMs?: number;
}

export type WebSearch = (input: WebSearchInput) => Promise<WebSearchResult>;

function requestBody(input: WebSearchInput) {
  return {
    query: input.query,
    search_depth: "basic",
    auto_parameters: false,
    topic: "general",
    max_results: input.maxResults,
    include_answer: false,
    include_raw_content: false,
    include_images: false,
    ...(input.excludeDomains.length > 0 && { exclude_domains: input.excludeDomains }),
    ...(input.country !== undefined && { country: input.country }),
  };
}

export function createTavilySearch({
  apiKey,
  fetchFunction = (url, init) => fetch(url, init),
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: TavilyClientOptions): WebSearch {
  return async (input) => {
    const response = await fetchFunction(TAVILY_SEARCH_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(requestBody(input)),
      signal: AbortSignal.timeout(timeoutMs),
    }).catch((error: unknown) => {
      throw new TavilyError("Tavily could not be reached", { cause: error });
    });

    if (!response.ok) {
      throw new TavilyError(
        failureMessages[response.status] ??
          `Tavily answered with status ${String(response.status)}`,
      );
    }
    const parsed = tavilyResponseSchema.safeParse(await response.json().catch(() => null));
    if (!parsed.success) throw new TavilyError("Tavily returned an unexpected answer");

    return {
      query: parsed.data.query,
      results: parsed.data.results
        .filter((result) => URL.canParse(result.url))
        .map((result) => ({
          title: result.title ?? "",
          url: result.url,
          content: result.content ?? "",
          score: result.score ?? 0,
        })),
    };
  };
}
