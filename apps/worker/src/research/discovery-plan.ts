import type { BusinessKind, Place } from "@caa/mcp-openstreetmap";
import type { SearchResult } from "@caa/mcp-search";
import type { CompanyCandidate } from "@caa/queue";
import type { ResearchTarget } from "@caa/shared";
import { isForeignCountrySite, siteAddressOf } from "../lib/domain.ts";
import { allHubCities, hubsFor, industrialAreasOf, isAllIndia } from "./india-hubs.ts";

export const EXCLUDED_DOMAINS = [
  "linkedin.com",
  "indiamart.com",
  "justdial.com",
  "tradeindia.com",
  "exportersindia.com",
  "sulekha.com",
  "yellowpages.in",
  "zaubacorp.com",
  "tofler.in",
  "thecompanycheck.com",
  "falconebiz.com",
  "ambitionbox.com",
  "glassdoor.com",
  "glassdoor.co.in",
  "naukri.com",
  "indeed.com",
  "foundit.in",
  "facebook.com",
  "instagram.com",
  "youtube.com",
  "twitter.com",
  "x.com",
  "wikipedia.org",
  "quora.com",
  "reddit.com",
  "medium.com",
  "amazon.in",
  "amazon.com",
  "flipkart.com",
  "google.com",
  "economictimes.indiatimes.com",
  "timesofindia.indiatimes.com",
  "indiatimes.com",
  "livemint.com",
  "business-standard.com",
  "hindustantimes.com",
  "moneycontrol.com",
  "financialexpress.com",
  "ndtv.com",
  "thehindu.com",
  "gov.in",
  "tavily.com",
  "autogorilla.com",
  "cisharyana.in",
  "kompass.com",
  "tracxn.com",
  "infoisinfo.co.in",
  "gujaratdirectory.com",
  "nic.in",
];

const LIST_ARTICLE_TITLE = /^(top|best)\b|\btop\s+\d+|\blist of\b|\bdirectory\b|\bnear me\b/i;
const TITLE_SEPARATORS = /\s*[|•]\s*|\s+[–—:·-]\s+/;
const GREETING_PREFIX = /^(welcome to|contact( us)?|about( us)?|home)\s+/i;
const GENERIC_TITLE_PART =
  /^(home|home page|homepage|welcome|index|official website|contact|contact us|about|about us)$/i;
const MAX_NAME_CHARS = 80;
const MAX_AREAS = 3;

const AREA_ALIASES: Record<string, string[]> = {
  "delhi ncr": ["Gurugram", "Noida", "Delhi"],
  ncr: ["Gurugram", "Noida", "Delhi"],
  gurgaon: ["Gurugram"],
  bangalore: ["Bengaluru"],
  bombay: ["Mumbai"],
  calcutta: ["Kolkata"],
  madras: ["Chennai"],
};

const KIND_KEYWORDS: [RegExp, BusinessKind[]][] = [
  [
    /manufactur|factory|industr|engineering|auto|textile|garment|steel|metal|plastic|chemical|pharma|machin|fabricat|electrical|packag|food process/i,
    ["factory", "office"],
  ],
  [
    /logistic|transport|warehous|courier|freight|shipping|fleet|supply chain/i,
    ["logistics", "office"],
  ],
  [/hospital|clinic|health|diagnostic|medical|pathology/i, ["healthcare"]],
  [/school|college|education|institute|academy|coaching|university/i, ["education"]],
];

const SMALL_COMPANY_WORDING = "Pvt Ltd";
const SEARCH_ROUNDS_PER_HUB = 2;

export interface SearchQuery {
  text: string;
  place: string;
}

function takeTurns<T>(lists: T[][]): T[] {
  const longest = Math.max(0, ...lists.map((list) => list.length));
  return Array.from({ length: longest }, (_unused, index) =>
    lists.flatMap((list) => list.slice(index, index + 1)),
  ).flat();
}

function companyKind(target: ResearchTarget): string {
  return businessKindsFor(target).includes("factory") ? "manufacturer" : "company";
}

function hubQueries(target: ResearchTarget, kind: string): SearchQuery[] {
  const perHub = hubsFor(target.industry).map((hub) =>
    [...industrialAreasOf(hub), hub].slice(0, SEARCH_ROUNDS_PER_HUB).map((place) => ({
      text: `${target.industry} ${kind} ${SMALL_COMPANY_WORDING} ${place}`,
      place: hub,
    })),
  );
  return takeTurns(perHub);
}

function areaQueries(target: ResearchTarget, kind: string): SearchQuery[] {
  const { industry, area } = target;
  const cities = osmAreaNames(area);
  const nearby = kind === "manufacturer" ? takeTurns(cities.map(industrialAreasOf)) : [];
  return [
    ...nearby.map((place) => ({
      text: `${industry} ${kind} ${SMALL_COMPANY_WORDING} ${place}`,
      place,
    })),
    { text: `${industry} ${kind} ${SMALL_COMPANY_WORDING} ${area}`, place: area },
    ...cities.map((city) => ({
      text: `${industry} ${kind} ${SMALL_COMPANY_WORDING} ${city}`,
      place: city,
    })),
    { text: `${industry} company ${area} contact us`, place: area },
    { text: `${industry} companies in ${area}`, place: area },
  ];
}

export function searchQueries(target: ResearchTarget): SearchQuery[] {
  const kind = companyKind(target);
  const queries = isAllIndia(target.area) ? hubQueries(target, kind) : areaQueries(target, kind);
  const seen = new Set<string>();
  return queries
    .map((query) => ({ ...query, text: query.text.trim() }))
    .filter((query) => {
      if (seen.has(query.text)) return false;
      seen.add(query.text);
      return true;
    });
}

export function businessKindsFor({ industry, service }: ResearchTarget): BusinessKind[] {
  const text = `${industry} ${service}`;
  const kinds = KIND_KEYWORDS.filter(([pattern]) => pattern.test(text)).flatMap(
    ([, matched]) => matched,
  );
  return kinds.length > 0 ? [...new Set(kinds)] : ["office"];
}

export function osmAreaNames(area: string): string[] {
  const alias = AREA_ALIASES[area.trim().toLowerCase()];
  return (alias ?? [area.trim()]).slice(0, MAX_AREAS);
}

export function areaNamesForMatching(area: string): string[] {
  if (isAllIndia(area)) return ["india", ...allHubCities().map((city) => city.toLowerCase())];
  const names = new Set([area.trim(), ...osmAreaNames(area)].map((name) => name.toLowerCase()));
  for (const [oldName, [newName, ...others]] of Object.entries(AREA_ALIASES)) {
    const isRename = newName !== undefined && others.length === 0;
    if (isRename && names.has(newName.toLowerCase())) names.add(oldName);
  }
  return [...names];
}

export function isExcludedDomain(domain: string): boolean {
  return EXCLUDED_DOMAINS.some(
    (excluded) => domain === excluded || domain.endsWith(`.${excluded}`),
  );
}

function isUsableDomain(domain: string): boolean {
  return !isExcludedDomain(domain) && !isForeignCountrySite(domain);
}

function titleCase(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function simplified(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function companyNameFrom(title: string, domain: string): string {
  const label = domain.split(".")[0] ?? domain;
  const parts = title
    .split(TITLE_SEPARATORS)
    .map((part) => part.trim().replace(GREETING_PREFIX, "").trim())
    .filter(
      (part) => part !== "" && part.length <= MAX_NAME_CHARS && !GENERIC_TITLE_PART.test(part),
    );
  const labelStart = simplified(label).slice(0, 4);
  const matching = parts.find((part) => simplified(part).includes(labelStart));
  return matching ?? parts[0] ?? titleCase(label);
}

export function candidatesFromSearch(results: SearchResult[], area: string): CompanyCandidate[] {
  return results.flatMap((result) => {
    const site = siteAddressOf(result.url);
    if (site === null || !isUsableDomain(site.domain)) return [];
    if (LIST_ARTICLE_TITLE.test(result.title)) return [];
    return [
      {
        name: companyNameFrom(result.title, site.domain),
        website: site.homepage,
        domain: site.domain,
        location: area,
      },
    ];
  });
}

export function candidatesFromPlaces(places: Place[], area: string): CompanyCandidate[] {
  return places.flatMap((place) => {
    const site = siteAddressOf(place.website);
    if (site === null || !isUsableDomain(site.domain)) return [];
    return [
      {
        name: place.name,
        website: site.homepage,
        domain: site.domain,
        location: place.address ?? area,
      },
    ];
  });
}

export function uniqueNewCandidates(
  candidates: CompanyCandidate[],
  knownDomains: ReadonlySet<string>,
): CompanyCandidate[] {
  const seen = new Set(knownDomains);
  return candidates.filter((candidate) => {
    if (seen.has(candidate.domain)) return false;
    seen.add(candidate.domain);
    return true;
  });
}
