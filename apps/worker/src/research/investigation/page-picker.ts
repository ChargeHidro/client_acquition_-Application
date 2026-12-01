import { domainOf } from "../../lib/domain.ts";
import type { PageLink } from "./site-reader.ts";
import { pageKey } from "./site-reader.ts";

const PAGE_TOPICS: RegExp[] = [
  /about|company|profile|who[\s-]?we[\s-]?are|overview|corporate|history/i,
  /product|service|solution|capabilit|infrastructure|facilit|plant|manufactur|machiner/i,
  /management|leadership|team|board|director|founder|promoter/i,
  /contact|reach[\s-]?us|enquir/i,
  /career|job|join|vacanc|recruit|opening/i,
  /news|media|press|event|blog|update|award/i,
  /client|customer|partner|industr/i,
];

const NOT_A_PAGE = /\.(pdf|jpe?g|png|gif|webp|svg|zip|docx?|xlsx?|pptx?|mp4)$/i;

function isCandidate(link: PageLink, domain: string, homepageKey: string): boolean {
  if (!URL.canParse(link.url)) return false;
  const { pathname } = new URL(link.url);
  return (
    domainOf(link.url) === domain && pageKey(link.url) !== homepageKey && !NOT_A_PAGE.test(pathname)
  );
}

function matchesTopic(link: PageLink, topic: RegExp): boolean {
  return topic.test(new URL(link.url).pathname) || topic.test(link.text);
}

export function pickPages(
  links: PageLink[],
  homepage: string,
  domain: string,
  maxPages: number,
): string[] {
  const homepageKey = pageKey(homepage);
  const candidates = links.filter((link) => isCandidate(link, domain, homepageKey));
  const picked = new Map<string, string>();
  for (const topic of PAGE_TOPICS) {
    if (picked.size >= maxPages) break;
    const match = candidates.find(
      (link) => !picked.has(pageKey(link.url)) && matchesTopic(link, topic),
    );
    if (match !== undefined) picked.set(pageKey(match.url), match.url);
  }
  return [...picked.values()];
}
