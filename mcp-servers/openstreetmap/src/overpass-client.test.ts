import { describe, expect, it } from "vitest";
import { OSM_ATTRIBUTION } from "./business-result.ts";
import { OverpassError, createOverpassSearch } from "./overpass-client.ts";

const USER_AGENT = "ClientAcquisitionAgent/0.1 (test)";
const input = { area: "Gurugram", kinds: ["factory" as const], limit: 10 };

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

function overpassWith(responses: (Response | Error)[]) {
  const requests: RequestInit[] = [];
  const waits: number[] = [];
  let clock = 0;
  const findBusinesses = createOverpassSearch({
    userAgent: USER_AGENT,
    endpoint: "https://overpass.example/api/interpreter",
    minIntervalMs: 2000,
    fetchFunction: (_url, init) => {
      requests.push(init);
      const next = responses[Math.min(requests.length - 1, responses.length - 1)];
      if (next === undefined) return Promise.reject(new Error("no response"));
      return next instanceof Error ? Promise.reject(next) : Promise.resolve(next.clone());
    },
    wait: (milliseconds) => {
      waits.push(milliseconds);
      clock += milliseconds;
      return Promise.resolve();
    },
    now: () => clock,
  });
  return { findBusinesses, requests, waits };
}

const elements = {
  elements: [
    { type: "node", id: 1, tags: { name: "Northwind", website: "https://northwind.example" } },
    { type: "node", id: 2 },
    "garbage",
  ],
};

describe("Overpass search", () => {
  it("sends the query as a form with a clear user agent", async () => {
    const { findBusinesses, requests } = overpassWith([jsonResponse(elements)]);

    const result = await findBusinesses(input);

    expect(requests[0]?.method).toBe("POST");
    expect(requests[0]?.headers).toMatchObject({ "User-Agent": USER_AGENT });
    const body = requests[0]?.body;
    expect(typeof body === "string" ? body : "").toMatch(/^data=%5Bout%3Ajson%5D/);
    expect(result).toEqual({
      area: "Gurugram",
      places: [
        {
          osmId: "node/1",
          name: "Northwind",
          website: "https://northwind.example/",
          address: null,
        },
      ],
      attribution: OSM_ATTRIBUTION,
    });
  });

  it("waits between queries so the public server is not hammered", async () => {
    const { findBusinesses, waits } = overpassWith([jsonResponse(elements)]);

    await Promise.all([findBusinesses(input), findBusinesses(input)]);

    expect(waits).toEqual([2000]);
  });

  it.each([429, 502, 503, 504])(
    "backs off for 30 seconds when the server answers %i",
    async (status) => {
      const { findBusinesses, waits } = overpassWith([
        jsonResponse({}, status),
        jsonResponse(elements),
      ]);

      await expect(findBusinesses(input)).rejects.toEqual(
        new OverpassError("OpenStreetMap is busy right now. Try again in a minute."),
      );
      await findBusinesses(input);

      expect(waits).toEqual([30_000]);
    },
  );

  it("explains other failures", async () => {
    const offline = overpassWith([new TypeError("fetch failed")]).findBusinesses;
    const broken = overpassWith([jsonResponse({ remark: "runtime error" })]).findBusinesses;
    const failing = overpassWith([jsonResponse({}, 400)]).findBusinesses;

    await expect(offline(input)).rejects.toThrow("OpenStreetMap could not be reached");
    await expect(broken(input)).rejects.toThrow("unexpected answer");
    await expect(failing(input)).rejects.toThrow("status 400");
  });
});
