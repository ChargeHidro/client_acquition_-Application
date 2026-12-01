import type { HTMLElement } from "node-html-parser";

const MAX_PHONES = 10;
const MAX_PROFILE_LINKS = 10;
const INDIA_COUNTRY_CODE = "91";
const NATIONAL_NUMBER = /^[1-9]\d{9}$/;
const REPEATED_DIGIT = /^(\d)\1+$/;
const PHONE_CANDIDATE = /\+?\(?\d[\d\s().-]{8,18}\d/g;
const PHONE_WORDS =
  /(phone|mobile|mob|tel|call|ph|contact|whatsapp|helpline|cell|☎|📞)[^\d]{0,25}$/i;
const PREFIXED = /^(\+\s*91|0)/;
const CONTEXT_CHARS = 30;
const PROFILE_HOSTS = /^(www\.)?(linkedin\.com|wa\.me|api\.whatsapp\.com|whatsapp\.com)$/i;
const LINKEDIN_PROFILE_PATH = /^\/(company|in|showcase)\/[^/]+/i;

function nationalNumber(candidate: string): string | null {
  const digits = candidate.replace(/\D/g, "");
  const national =
    digits.length === 12 && digits.startsWith(INDIA_COUNTRY_CODE)
      ? digits.slice(2)
      : digits.length === 11 && digits.startsWith("0")
        ? digits.slice(1)
        : digits;
  if (!NATIONAL_NUMBER.test(national) || REPEATED_DIGIT.test(national)) return null;
  return national;
}

function telNumbers(root: HTMLElement): string[] {
  return root
    .querySelectorAll('a[href^="tel:"]')
    .map((anchor) => (anchor.getAttribute("href") ?? "").slice("tel:".length));
}

function textNumbers(text: string): string[] {
  const found: string[] = [];
  for (const match of text.matchAll(PHONE_CANDIDATE)) {
    const candidate = match[0].trim();
    const before = text.slice(Math.max(0, match.index - CONTEXT_CHARS), match.index);
    if (PREFIXED.test(candidate) || PHONE_WORDS.test(before)) found.push(candidate);
  }
  return found;
}

export function publishedPhones(root: HTMLElement, text: string): string[] {
  const phones = new Set<string>();
  for (const candidate of [...telNumbers(root), ...textNumbers(text)]) {
    const national = nationalNumber(candidate);
    if (national !== null) phones.add(`+${INDIA_COUNTRY_CODE}${national}`);
    if (phones.size === MAX_PHONES) break;
  }
  return [...phones];
}

function profileLink(href: string, pageUrl: URL): string | null {
  if (!URL.canParse(href, pageUrl)) return null;
  const target = new URL(href, pageUrl);
  if (target.protocol !== "https:" && target.protocol !== "http:") return null;
  if (!PROFILE_HOSTS.test(target.hostname)) return null;
  const isLinkedIn = target.hostname.toLowerCase().endsWith("linkedin.com");
  if (isLinkedIn && !LINKEDIN_PROFILE_PATH.test(target.pathname)) return null;
  target.hash = "";
  if (isLinkedIn) target.search = "";
  target.protocol = "https:";
  return target.toString();
}

export function profileLinks(root: HTMLElement, pageUrl: URL): string[] {
  const links = new Set<string>();
  for (const anchor of root.querySelectorAll("a[href]")) {
    const link = profileLink(anchor.getAttribute("href") ?? "", pageUrl);
    if (link !== null) links.add(link);
    if (links.size === MAX_PROFILE_LINKS) break;
  }
  return [...links];
}
