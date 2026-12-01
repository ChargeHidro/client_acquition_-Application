import { z } from "zod";

export const WEB_SEARCH_TOOL = "web_search";

export const MAX_SEARCH_RESULTS = 20;
export const MAX_EXCLUDED_DOMAINS = 150;

export const webSearchInputShape = {
  query: z.string().trim().min(2).max(400).describe("What to search for"),
  maxResults: z
    .number()
    .int()
    .min(1)
    .max(MAX_SEARCH_RESULTS)
    .default(10)
    .describe("How many results to return, at most 20"),
  excludeDomains: z
    .array(z.string().min(3))
    .max(MAX_EXCLUDED_DOMAINS)
    .default([])
    .describe("Domains to leave out of the results"),
  country: z.enum(["india"]).optional().describe("Prefer results from this country"),
};

export const webSearchInputSchema = z.object(webSearchInputShape);

export type WebSearchInput = z.infer<typeof webSearchInputSchema>;

export const searchResultSchema = z.object({
  title: z.string(),
  url: z.url(),
  content: z.string(),
  score: z.number(),
});

export type SearchResult = z.infer<typeof searchResultSchema>;

export const webSearchResultShape = {
  query: z.string(),
  results: z.array(searchResultSchema),
};

export const webSearchResultSchema = z.object(webSearchResultShape);

export type WebSearchResult = z.infer<typeof webSearchResultSchema>;
