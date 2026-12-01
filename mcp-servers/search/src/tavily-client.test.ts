import { describe, expect, it } from "vitest";
import { webSearchInputSchema } from "./search-result.ts";
import { TavilyError, createTavilySearch } from "./tavily-client.ts";

const API_KEY = "tvly-test-key-123";

interface RecordedRequest {
  url: string;
  init: RequestInit;
}

function searchReturning(response: Response | Error) {
  const requests: RecordedRequest[] = [];
  const search = createTavilySearch({
    apiKey: API_KEY,
    fetchFunction: (url, init) => {
      requests.push({ url, init });
      return response instanceof Error ? Promise.reject(response) : Promise.resolve(response);
    },
  });
  return { search, requests };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

const input = webSearchInputSchema.parse({
  query: "auto component manufacturers Gurugram",
  maxResults: 5,
  excludeDomains: ["indiamart.com"],
  country: "india",
});

describe("Tavily search", () => {
  it("always asks for a 1-credit basic search with the key in the header", async () => {
    const { search, requests } = searchReturning(jsonResponse({ query: input.query, results: [] }));

    await search(input);

    const [request] = requests;
    expect(request?.url).toBe("https://api.tavily.com/search");
    expect(request?.init.method).toBe("POST");
    expect(request?.init.headers).toMatchObject({ Authorization: `Bearer ${API_KEY}` });
    const body = request?.init.body;
    expect(typeof body).toBe("string");
    expect(JSON.parse(typeof body === "string" ? body : "null")).toEqual({
      query: input.query,
      search_depth: "basic",
      auto_parameters: false,
      topic: "general",
      max_results: 5,
      include_answer: false,
      include_raw_content: false,
      include_images: false,
      exclude_domains: ["indiamart.com"],
      country: "india",
    });
  });

  it("returns cleaned results and drops broken addresses", async () => {
    const { search } = searchReturning(
      jsonResponse({
        query: input.query,
        results: [
          {
            title: "Northwind Auto",
            url: "https://northwind.example/",
            content: "Parts",
            score: 0.9,
          },
          { title: null, url: "https://contoso.example/about", content: null, score: null },
          { title: "Broken", url: "not a url", content: "", score: 0.1 },
        ],
        images: [],
        response_time: 1.2,
      }),
    );

    expect((await search(input)).results).toEqual([
      { title: "Northwind Auto", url: "https://northwind.example/", content: "Parts", score: 0.9 },
      { title: "", url: "https://contoso.example/about", content: "", score: 0 },
    ]);
  });

  it.each([
    [401, "Tavily rejected the API key. Check the Tavily key in Settings."],
    [432, "The Tavily plan limit is reached for this month."],
    [429, "Tavily is receiving too many requests. Try again shortly."],
    [500, "Tavily answered with status 500"],
  ])("explains a %i answer", async (status, message) => {
    const { search } = searchReturning(jsonResponse({ detail: "x" }, status));

    await expect(search(input)).rejects.toEqual(new TavilyError(message));
  });

  it("explains an unreachable or malformed Tavily", async () => {
    const offline = searchReturning(new TypeError("fetch failed")).search;
    const malformed = searchReturning(jsonResponse({ unexpected: true })).search;

    await expect(offline(input)).rejects.toThrow("Tavily could not be reached");
    await expect(malformed(input)).rejects.toThrow("Tavily returned an unexpected answer");
  });

  it("never puts the key in an error message", async () => {
    const { search } = searchReturning(jsonResponse({}, 401));

    await expect(search(input)).rejects.not.toThrow(API_KEY);
  });
});
