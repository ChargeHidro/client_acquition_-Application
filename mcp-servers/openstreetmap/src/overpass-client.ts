import { setTimeout as sleep } from "node:timers/promises";
import { z } from "zod";
import type { FindBusinessesInput, FindBusinessesResult } from "./business-result.ts";
import { OSM_ATTRIBUTION } from "./business-result.ts";
import { buildOverpassQuery } from "./overpass-query.ts";
import { overpassElementSchema, placesFrom } from "./places.ts";

const DEFAULT_MIN_INTERVAL_MS = 2000;
const BUSY_PAUSE_MS = 30_000;
const REQUEST_TIMEOUT_MS = 90_000;
const BUSY_STATUSES = new Set([429, 502, 503, 504]);

const overpassResponseSchema = z.object({ elements: z.array(z.unknown()) });

export class OverpassError extends Error {
  override name = "OverpassError";
}

type FetchFunction = (url: string, init: RequestInit) => Promise<Response>;

interface OverpassOptions {
  userAgent: string;
  endpoint: string;
  fetchFunction?: FetchFunction;
  minIntervalMs?: number;
  wait?: (milliseconds: number) => Promise<void>;
  now?: () => number;
}

export type FindBusinesses = (input: FindBusinessesInput) => Promise<FindBusinessesResult>;

export function createOverpassSearch({
  userAgent,
  endpoint,
  fetchFunction = (url, init) => fetch(url, init),
  minIntervalMs = DEFAULT_MIN_INTERVAL_MS,
  wait = (milliseconds) => sleep(milliseconds),
  now = Date.now,
}: OverpassOptions): FindBusinesses {
  let queue: Promise<unknown> = Promise.resolve();
  let nextAllowedAt = 0;

  async function waitForTurn(): Promise<void> {
    const delay = nextAllowedAt - now();
    if (delay > 0) await wait(delay);
  }

  async function query(input: FindBusinessesInput): Promise<FindBusinessesResult> {
    await waitForTurn();
    const response = await fetchFunction(endpoint, {
      method: "POST",
      headers: {
        "User-Agent": userAgent,
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: `data=${encodeURIComponent(buildOverpassQuery(input))}`,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
      .catch((error: unknown) => {
        throw new OverpassError("OpenStreetMap could not be reached", { cause: error });
      })
      .finally(() => {
        nextAllowedAt = now() + minIntervalMs;
      });

    if (BUSY_STATUSES.has(response.status)) {
      nextAllowedAt = now() + BUSY_PAUSE_MS;
      throw new OverpassError("OpenStreetMap is busy right now. Try again in a minute.");
    }
    if (!response.ok) {
      throw new OverpassError(`OpenStreetMap answered with status ${String(response.status)}`);
    }
    const parsed = overpassResponseSchema.safeParse(await response.json().catch(() => null));
    if (!parsed.success) throw new OverpassError("OpenStreetMap returned an unexpected answer");

    const elements = parsed.data.elements.flatMap((element) => {
      const valid = overpassElementSchema.safeParse(element);
      return valid.success ? [valid.data] : [];
    });
    return {
      area: input.area,
      places: placesFrom(elements, input.limit),
      attribution: OSM_ATTRIBUTION,
    };
  }

  return (input) => {
    const result = queue.then(() => query(input));
    queue = result.catch(() => undefined);
    return result;
  };
}
