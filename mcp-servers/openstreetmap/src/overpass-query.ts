import type { BusinessKind, FindBusinessesInput } from "./business-result.ts";

const QUERY_TIMEOUT_SECONDS = 60;
const QUERY_MAX_BYTES = 64 * 1024 * 1024;
const WEBSITE_TAGS = ["website", "contact:website"];

const kindFilters: Record<BusinessKind, string[]> = {
  factory: ['["man_made"="works"]', '["industrial"]', '["landuse"="industrial"]', '["craft"]'],
  office: ['["office"]'],
  logistics: ['["industrial"="warehouse"]', '["building"="warehouse"]', '["office"="logistics"]'],
  healthcare: ['["amenity"="hospital"]', '["amenity"="clinic"]', '["healthcare"]'],
  education: ['["amenity"~"^(school|college|university)$"]'],
};

function quoted(value: string): string {
  return `"${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
}

export function buildOverpassQuery({ area, kinds, limit }: FindBusinessesInput): string {
  const areaName = quoted(area);
  const filters = [...new Set(kinds.flatMap((kind) => kindFilters[kind]))];
  const statements = filters.flatMap((filter) =>
    WEBSITE_TAGS.map((tag) => `  nwr["name"]${filter}["${tag}"](area.searchArea);`),
  );
  return [
    `[out:json][timeout:${String(QUERY_TIMEOUT_SECONDS)}][maxsize:${String(QUERY_MAX_BYTES)}];`,
    "(",
    `  area["name"=${areaName}]["boundary"="administrative"];`,
    `  area["name:en"=${areaName}]["boundary"="administrative"];`,
    ")->.searchArea;",
    "(",
    ...statements,
    ");",
    `out tags center ${String(limit)};`,
  ].join("\n");
}
