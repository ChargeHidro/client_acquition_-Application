import { getPublicSuffix, parse } from "tldts";

const WWW_PREFIX = "www.";
const HOME_COUNTRY_CODE = "in";
const COUNTRY_CODES_USED_GLOBALLY = new Set(["co", "io", "ai", "me", "tv", "cc"]);
const COUNTRY_CODE_LENGTH = 2;

export interface SiteAddress {
  domain: string;
  homepage: string;
}

function webUrl(website: string): URL | null {
  if (!URL.canParse(website)) return null;
  const url = new URL(website);
  return url.protocol === "http:" || url.protocol === "https:" ? url : null;
}

export function domainOf(website: string): string | null {
  const url = webUrl(website);
  if (url === null) return null;
  const { domain, isIp } = parse(url.hostname);
  if (isIp === true || domain === null) return null;
  return domain.toLowerCase();
}

export function siteAddressOf(website: string): SiteAddress | null {
  const url = webUrl(website);
  const domain = domainOf(website);
  if (url === null || domain === null) return null;
  const host = url.hostname.toLowerCase();
  const isMainHost = host === domain || host === `${WWW_PREFIX}${domain}`;
  const homepage = isMainHost ? `${url.protocol}//${url.host}/` : `https://${domain}/`;
  return { domain, homepage };
}

export function isForeignCountrySite(domain: string): boolean {
  const suffix = getPublicSuffix(domain) ?? "";
  const topLevel = suffix.split(".").at(-1) ?? "";
  if (topLevel.length !== COUNTRY_CODE_LENGTH || topLevel === HOME_COUNTRY_CODE) return false;
  return !COUNTRY_CODES_USED_GLOBALLY.has(topLevel);
}
