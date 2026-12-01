import { z } from "zod";
import type { Place } from "./business-result.ts";

export const overpassElementSchema = z.object({
  type: z.string(),
  id: z.number(),
  tags: z.record(z.string(), z.string()).default({}),
});

export type OverpassElement = z.infer<typeof overpassElementSchema>;

const ADDRESS_PARTS = ["addr:suburb", "addr:city", "addr:district", "addr:postcode"];
const WWW_PREFIX = /^www\./;

function websiteOf(tags: Record<string, string>): string | null {
  const raw = (tags.website ?? tags["contact:website"] ?? "").trim().split(/[;\s]/)[0] ?? "";
  if (raw === "") return null;
  const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  if (!URL.canParse(candidate)) return null;
  const url = new URL(candidate);
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (!url.hostname.includes(".")) return null;
  return url.toString();
}

function addressOf(tags: Record<string, string>): string | null {
  const street = [tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" ");
  const parts = [street, ...ADDRESS_PARTS.map((key) => tags[key] ?? "")].filter(
    (part) => part !== "",
  );
  return parts.length > 0 ? parts.join(", ") : null;
}

function siteKey(website: string): string {
  return new URL(website).hostname.toLowerCase().replace(WWW_PREFIX, "");
}

export function placesFrom(elements: OverpassElement[], limit: number): Place[] {
  const places = new Map<string, Place>();
  for (const element of elements) {
    const name = (element.tags.name ?? element.tags["name:en"] ?? "").trim();
    const website = websiteOf(element.tags);
    if (name === "" || website === null) continue;
    const key = siteKey(website);
    if (places.has(key)) continue;
    places.set(key, {
      osmId: `${element.type}/${String(element.id)}`,
      name,
      website,
      address: addressOf(element.tags),
    });
    if (places.size === limit) break;
  }
  return [...places.values()];
}
