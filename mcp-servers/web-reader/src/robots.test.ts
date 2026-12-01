import { describe, expect, it } from "vitest";
import { createRobotsPolicy } from "./robots.ts";
import type { FetchedResponse, Fetcher } from "./safe-fetch.ts";
import { FetchRefusedError } from "./safe-fetch.ts";

const USER_AGENT = "ClientAcquisitionAgent/0.1";

function robotsResponse(status: number, body = ""): FetchedResponse {
  return {
    url: "https://site.example/robots.txt",
    status,
    contentType: "text/plain",
    body,
    truncated: false,
  };
}

function countingFetcher(response: FetchedResponse | Error) {
  const requested: string[] = [];
  const fetcher: Fetcher = (url) => {
    requested.push(url);
    return response instanceof Error ? Promise.reject(response) : Promise.resolve(response);
  };
  return { fetcher, requested };
}

describe("robots policy", () => {
  it("follows the rules in robots.txt", async () => {
    const { fetcher } = countingFetcher(robotsResponse(200, "User-agent: *\nDisallow: /private\n"));
    const robots = createRobotsPolicy({ fetcher, userAgent: USER_AGENT });

    expect(await robots.isAllowed(new URL("https://site.example/about"))).toBe(true);
    expect(await robots.isAllowed(new URL("https://site.example/private/report"))).toBe(false);
  });

  it("allows everything when there is no robots.txt", async () => {
    const robots = createRobotsPolicy({
      fetcher: countingFetcher(robotsResponse(404)).fetcher,
      userAgent: USER_AGENT,
    });

    expect(await robots.isAllowed(new URL("https://site.example/anything"))).toBe(true);
  });

  it("reads nothing when robots.txt fails or cannot be fetched", async () => {
    const serverError = createRobotsPolicy({
      fetcher: countingFetcher(robotsResponse(503)).fetcher,
      userAgent: USER_AGENT,
    });
    const unreachable = createRobotsPolicy({
      fetcher: countingFetcher(new Error("timeout")).fetcher,
      userAgent: USER_AGENT,
    });

    expect(await serverError.isAllowed(new URL("https://site.example/"))).toBe(false);
    expect(await unreachable.isAllowed(new URL("https://site.example/"))).toBe(false);
  });

  it("passes on a safety refusal instead of treating it as a robots rule", async () => {
    const robots = createRobotsPolicy({
      fetcher: countingFetcher(new FetchRefusedError("intranet.example is not public")).fetcher,
      userAgent: USER_AGENT,
    });

    await expect(robots.isAllowed(new URL("https://intranet.example/"))).rejects.toBeInstanceOf(
      FetchRefusedError,
    );
  });

  it("fetches robots.txt once per site until the cache expires", async () => {
    let currentTime = 0;
    const { fetcher, requested } = countingFetcher(robotsResponse(200, ""));
    const robots = createRobotsPolicy({
      fetcher,
      userAgent: USER_AGENT,
      cacheMs: 1000,
      now: () => currentTime,
    });

    await robots.isAllowed(new URL("https://site.example/a"));
    await robots.isAllowed(new URL("https://site.example/b"));
    currentTime = 2000;
    await robots.isAllowed(new URL("https://site.example/c"));

    expect(requested).toEqual([
      "https://site.example/robots.txt",
      "https://site.example/robots.txt",
    ]);
  });
});
