import type { ChannelKind } from "@caa/shared";
import type { FoundChannel } from "../research-services.ts";
import type { PageRecord } from "./site-reader.ts";

const MAX_PER_KIND = 5;
const CONTACT_PAGE = /contact|reach[\s-]?us|enquir/i;
const LINKEDIN_COMPANY = /^https:\/\/(www\.)?linkedin\.com\/(company|showcase)\//i;
const WHATSAPP_LINK = /^https:\/\/(wa\.me|api\.whatsapp\.com|(www\.)?whatsapp\.com)\//i;

function profileKind(link: string): ChannelKind | null {
  if (LINKEDIN_COMPANY.test(link)) return "linkedin";
  if (WHATSAPP_LINK.test(link)) return "whatsapp";
  return null;
}

function contactPage(pages: PageRecord[]): FoundChannel[] {
  const page = pages.find((read) => CONTACT_PAGE.test(new URL(read.url).pathname));
  return page === undefined ? [] : [{ kind: "contact-page", value: page.url, sourceUrl: page.url }];
}

function limitPerKind(channels: FoundChannel[]): FoundChannel[] {
  const seen = new Set<string>();
  const counts = new Map<ChannelKind, number>();
  return channels.filter((channel) => {
    const key = `${channel.kind}:${channel.value}`;
    const count = counts.get(channel.kind) ?? 0;
    if (seen.has(key) || count >= MAX_PER_KIND) return false;
    seen.add(key);
    counts.set(channel.kind, count + 1);
    return true;
  });
}

export function channelsFrom(pages: PageRecord[]): FoundChannel[] {
  const found = pages.flatMap((page) => [
    ...page.emails.map((email) => ({ kind: "email" as const, value: email, sourceUrl: page.url })),
    ...page.phones.map((phone) => ({ kind: "phone" as const, value: phone, sourceUrl: page.url })),
    ...page.profileLinks.flatMap((link) => {
      const kind = profileKind(link);
      return kind === null ? [] : [{ kind, value: link, sourceUrl: page.url }];
    }),
  ]);
  return limitPerKind([...contactPage(pages), ...found]);
}
