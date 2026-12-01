import type { HTMLElement } from "node-html-parser";
import { parse } from "node-html-parser";
import { profileLinks, publishedPhones } from "./contact-details.ts";

const NOISE_SELECTORS = "script, style, noscript, svg, iframe, template, canvas, object, embed";
const MAX_LINKS = 60;
const MAX_LINK_TEXT_CHARS = 80;
const MAX_EMAILS = 20;
const EMAIL_PATTERN = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const EMAIL_SHAPE = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i;
const FILE_LIKE_EMAIL = /\.(png|jpe?g|gif|webp|svg|avif)$/i;
const WWW_PREFIX = /^www\./;

export interface PageLink {
  url: string;
  text: string;
}

export interface PageContent {
  title: string | null;
  text: string;
  links: PageLink[];
  emails: string[];
  phones: string[];
  profileLinks: string[];
}

function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function readableText(root: HTMLElement): string {
  return root.structuredText
    .split("\n")
    .map(collapseWhitespace)
    .filter((line) => line !== "")
    .join("\n");
}

function siteOf(hostname: string): string {
  return hostname.toLowerCase().replace(WWW_PREFIX, "");
}

function sameSiteLinks(root: HTMLElement, pageUrl: URL): PageLink[] {
  const site = siteOf(pageUrl.hostname);
  const links = new Map<string, PageLink>();
  for (const anchor of root.querySelectorAll("a[href]")) {
    const href = anchor.getAttribute("href") ?? "";
    if (!URL.canParse(href, pageUrl)) continue;
    const target = new URL(href, pageUrl);
    target.hash = "";
    const isWebPage = target.protocol === "http:" || target.protocol === "https:";
    if (!isWebPage || siteOf(target.hostname) !== site) continue;
    const url = target.toString();
    if (url === pageUrl.toString() || links.has(url)) continue;
    links.set(url, { url, text: collapseWhitespace(anchor.text).slice(0, MAX_LINK_TEXT_CHARS) });
    if (links.size === MAX_LINKS) break;
  }
  return [...links.values()];
}

function mailtoAddresses(root: HTMLElement): string[] {
  return root
    .querySelectorAll('a[href^="mailto:"]')
    .map((anchor) => (anchor.getAttribute("href") ?? "").slice("mailto:".length).split("?")[0])
    .filter((address): address is string => address !== undefined && address !== "")
    .map((address) => decodeURIComponent(address));
}

function publishedEmails(root: HTMLElement, text: string): string[] {
  const candidates = [...mailtoAddresses(root), ...(text.match(EMAIL_PATTERN) ?? [])];
  const emails = new Set<string>();
  for (const candidate of candidates) {
    const email = candidate.trim().toLowerCase();
    if (!EMAIL_SHAPE.test(email) || FILE_LIKE_EMAIL.test(email)) continue;
    emails.add(email);
    if (emails.size === MAX_EMAILS) break;
  }
  return [...emails];
}

export function extractPageContent(html: string, pageUrl: URL): PageContent {
  const root = parse(html, { comment: false });
  for (const element of root.querySelectorAll(NOISE_SELECTORS)) {
    element.remove();
  }
  const title = collapseWhitespace(root.querySelector("title")?.text ?? "");
  const body = root.querySelector("body") ?? root;
  const text = readableText(body);
  return {
    title: title === "" ? null : title,
    text,
    links: sameSiteLinks(body, pageUrl),
    emails: publishedEmails(body, text),
    phones: publishedPhones(body, text),
    profileLinks: profileLinks(body, pageUrl),
  };
}
