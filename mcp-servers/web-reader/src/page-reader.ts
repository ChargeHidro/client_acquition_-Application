import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { extractPageContent } from "./page-content.ts";
import type { ReadPageResult } from "./read-page-result.ts";
import type { RobotsPolicy } from "./robots.ts";
import type { Fetcher } from "./safe-fetch.ts";
import { FetchRefusedError, assertPublicWebAddress } from "./safe-fetch.ts";

const DEFAULT_MAX_TEXT_CHARS = 30_000;
const DEFAULT_MIN_HOST_INTERVAL_MS = 1000;
const HTML_TYPES = ["text/html", "application/xhtml+xml"];
const PLAIN_TEXT_TYPE = "text/plain";
const BLOCKED_DOMAINS = ["linkedin.com", "indiamart.com", "justdial.com"];
const GOOGLE_HOST = /(^|\.)google\.[a-z.]+$/;

export class ReadPageError extends Error {
  override name = "ReadPageError";
}

export interface PageReaderOptions {
  fetcher: Fetcher;
  robots: RobotsPolicy;
  maxTextChars?: number;
  minHostIntervalMs?: number;
  wait?: (milliseconds: number) => Promise<void>;
  now?: () => number;
}

export type PageReader = (address: string) => Promise<ReadPageResult>;

function isBlockedSite(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return (
    GOOGLE_HOST.test(host) ||
    BLOCKED_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`))
  );
}

function mediaType(contentType: string): string {
  return (contentType.split(";")[0] ?? "").trim().toLowerCase();
}

function parseAddress(address: string): URL {
  if (!URL.canParse(address)) throw new ReadPageError("This is not a valid web address");
  return new URL(address);
}

function sha256(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

export function createPageReader({
  fetcher,
  robots,
  maxTextChars = DEFAULT_MAX_TEXT_CHARS,
  minHostIntervalMs = DEFAULT_MIN_HOST_INTERVAL_MS,
  wait = (milliseconds) => sleep(milliseconds),
  now = Date.now,
}: PageReaderOptions): PageReader {
  const nextAllowedAt = new Map<string, number>();

  async function waitForTurn(host: string): Promise<void> {
    const startAt = Math.max(now(), nextAllowedAt.get(host) ?? 0);
    nextAllowedAt.set(host, startAt + minHostIntervalMs);
    const delay = startAt - now();
    if (delay > 0) await wait(delay);
  }

  async function refusalAsReadError<T>(check: () => T | Promise<T>): Promise<T> {
    try {
      return await check();
    } catch (error) {
      if (error instanceof FetchRefusedError) throw new ReadPageError(error.message);
      throw error;
    }
  }

  async function assertAllowed(url: URL): Promise<void> {
    await refusalAsReadError(() => {
      assertPublicWebAddress(url);
    });
    if (isBlockedSite(url)) {
      throw new ReadPageError(`${url.hostname} is not read by this app (platform rules)`);
    }
    if (!(await refusalAsReadError(() => robots.isAllowed(url)))) {
      throw new ReadPageError(`robots.txt of ${url.hostname} does not allow reading this page`);
    }
  }

  async function fetchPage(url: URL) {
    try {
      return await fetcher(url.toString());
    } catch (error) {
      if (error instanceof FetchRefusedError) throw new ReadPageError(error.message);
      throw new ReadPageError(`Could not load ${url.hostname}`, { cause: error });
    }
  }

  return async (address) => {
    const url = parseAddress(address);
    await assertAllowed(url);
    await waitForTurn(url.hostname);
    const response = await fetchPage(url);
    const finalUrl = new URL(response.url);
    if (finalUrl.toString() !== url.toString()) await assertAllowed(finalUrl);
    if (response.status >= 400) {
      throw new ReadPageError(`The page answered with status ${String(response.status)}`);
    }

    const type = mediaType(response.contentType);
    const isHtml = HTML_TYPES.includes(type);
    if (!isHtml && type !== PLAIN_TEXT_TYPE) {
      throw new ReadPageError(`This is not a web page (${type || "unknown type"})`);
    }
    const content = isHtml
      ? extractPageContent(response.body, finalUrl)
      : {
          title: null,
          text: response.body.trim(),
          links: [],
          emails: [],
          phones: [],
          profileLinks: [],
        };
    const textTruncated = content.text.length > maxTextChars;
    const text = textTruncated ? content.text.slice(0, maxTextChars) : content.text;

    return {
      url: finalUrl.toString(),
      status: response.status,
      title: content.title,
      text,
      truncated: textTruncated || response.truncated,
      contentHash: sha256(text),
      links: content.links,
      emails: content.emails,
      phones: content.phones,
      profileLinks: content.profileLinks,
    };
  };
}
