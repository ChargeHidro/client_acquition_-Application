import robotsParser from "robots-parser";
import type { Fetcher } from "./safe-fetch.ts";
import { FetchRefusedError } from "./safe-fetch.ts";

const DEFAULT_CACHE_MS = 60 * 60 * 1000;
const DISALLOW_EVERYTHING = "User-agent: *\nDisallow: /";
const ALLOW_EVERYTHING = "";

export interface RobotsPolicy {
  isAllowed: (url: URL) => Promise<boolean>;
}

interface RobotsPolicyOptions {
  fetcher: Fetcher;
  userAgent: string;
  cacheMs?: number;
  now?: () => number;
}

interface CachedRules {
  rules: string;
  fetchedAt: number;
}

function rulesFor(status: number, body: string): string {
  if (status >= 200 && status < 300) return body;
  if (status >= 400 && status < 500) return ALLOW_EVERYTHING;
  return DISALLOW_EVERYTHING;
}

export function createRobotsPolicy({
  fetcher,
  userAgent,
  cacheMs = DEFAULT_CACHE_MS,
  now = Date.now,
}: RobotsPolicyOptions): RobotsPolicy {
  const cache = new Map<string, CachedRules>();

  async function rulesForOrigin(origin: string): Promise<string> {
    const cached = cache.get(origin);
    if (cached && now() - cached.fetchedAt < cacheMs) return cached.rules;
    const rules = await fetcher(`${origin}/robots.txt`).then(
      (response) => rulesFor(response.status, response.body),
      (error: unknown) => {
        if (error instanceof FetchRefusedError) throw error;
        return DISALLOW_EVERYTHING;
      },
    );
    cache.set(origin, { rules, fetchedAt: now() });
    return rules;
  }

  return {
    isAllowed: async (url) => {
      const rules = await rulesForOrigin(url.origin);
      const robots = robotsParser(`${url.origin}/robots.txt`, rules);
      return robots.isAllowed(url.toString(), userAgent) !== false;
    },
  };
}
