import { describe, expect, it } from "vitest";
import { findBusinessesInputSchema } from "./business-result.ts";
import { buildOverpassQuery } from "./overpass-query.ts";

describe("buildOverpassQuery", () => {
  it("looks inside the named administrative area for named places with a website", () => {
    const query = buildOverpassQuery({ area: "Gurugram", kinds: ["factory"], limit: 50 });

    expect(query).toContain("[out:json][timeout:60]");
    expect(query).toContain('area["name"="Gurugram"]["boundary"="administrative"];');
    expect(query).toContain('area["name:en"="Gurugram"]["boundary"="administrative"];');
    expect(query).toContain('nwr["name"]["man_made"="works"]["website"](area.searchArea);');
    expect(query).toContain('nwr["name"]["industrial"]["contact:website"](area.searchArea);');
    expect(query.trim().endsWith("out tags center 50;")).toBe(true);
  });

  it("combines kinds without repeating filters", () => {
    const query = buildOverpassQuery({
      area: "Pune",
      kinds: ["office", "office", "logistics"],
      limit: 10,
    });

    expect(query.match(/\["office"\]\["website"\]/g)).toHaveLength(1);
    expect(query).toContain('["industrial"="warehouse"]');
  });

  it("escapes quotes and backslashes in the area name", () => {
    const query = buildOverpassQuery({ area: 'A"B\\C', kinds: ["office"], limit: 1 });

    expect(query).toContain('area["name"="A\\"B\\\\C"]');
  });

  it("only accepts plain place names as input", () => {
    expect(
      findBusinessesInputSchema.safeParse({ area: "Gurugram", kinds: ["office"] }).success,
    ).toBe(true);
    expect(
      findBusinessesInputSchema.safeParse({ area: 'x"];out;', kinds: ["office"] }).success,
    ).toBe(false);
  });
});
