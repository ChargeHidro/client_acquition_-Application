import type { Database } from "@caa/db";
import type { Kysely } from "kysely";
import { z } from "zod";
import type { FoundContact } from "../research-services.ts";
import type { CompanyFindings, FindingContact, FindingFact } from "./company-findings.ts";
import type { PageRecord } from "./site-reader.ts";
import { pageKey } from "./site-reader.ts";

export const MIN_QUOTE_CHARS = 8;

const emailSchema = z.email();
const HONORIFIC = /^(mr|mrs|ms|miss|dr|shri|smt|sh|prof)(\.\s*|\s+)/i;

export interface PageText {
  url: string;
  captureId: string;
  text: string;
  emails: string[];
}

export interface CheckedFact extends FindingFact {
  verified: boolean;
  pageCaptureId: string | null;
}

export interface CheckedFindings {
  facts: CheckedFact[];
  contacts: FoundContact[];
}

export function normalizeForMatching(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[‐-―]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function appearsIn(snippet: string, pageText: string): boolean {
  const normalized = normalizeForMatching(snippet);
  return (
    normalized.length >= MIN_QUOTE_CHARS && normalizeForMatching(pageText).includes(normalized)
  );
}

export async function loadPageTexts(
  db: Kysely<Database>,
  pagesRead: PageRecord[],
): Promise<PageText[]> {
  const captureIds = pagesRead.flatMap((page) => (page.captureId === null ? [] : [page.captureId]));
  if (captureIds.length === 0) return [];
  const rows = await db
    .selectFrom("pageCaptures")
    .select(["id", "content"])
    .where("id", "in", captureIds)
    .where("content", "is not", null)
    .execute();
  const contentById = new Map(rows.map((row) => [row.id, row.content ?? ""]));
  return pagesRead.flatMap((page) => {
    const text = page.captureId === null ? undefined : contentById.get(page.captureId);
    if (page.captureId === null || text === undefined) return [];
    return [{ url: page.url, captureId: page.captureId, text, emails: page.emails }];
  });
}

function pageFinder(pages: PageText[]): (url: string) => PageText | null {
  const byKey = new Map(pages.map((page) => [pageKey(page.url), page]));
  return (url) => byKey.get(pageKey(url)) ?? null;
}

function checkFact(fact: FindingFact, page: PageText | null): CheckedFact {
  return {
    ...fact,
    verified: page !== null && appearsIn(fact.quote, page.text),
    pageCaptureId: page?.captureId ?? null,
  };
}

function publishedEmail(contact: FindingContact, page: PageText): string | null {
  const email = contact.email?.trim().toLowerCase() ?? "";
  if (!emailSchema.safeParse(email).success) return null;
  const listed = page.emails.some((pageEmail) => pageEmail.toLowerCase() === email);
  return listed || normalizeForMatching(page.text).includes(email) ? email : null;
}

export function withoutHonorific(name: string): string {
  return name.trim().replace(HONORIFIC, "").trim();
}

function checkContact(contact: FindingContact, page: PageText | null): FoundContact | null {
  const name = withoutHonorific(contact.name);
  if (page === null || name === "") return null;
  if (!normalizeForMatching(page.text).includes(normalizeForMatching(name))) return null;
  const email = publishedEmail(contact, page);
  return {
    name,
    title: contact.title.trim(),
    email,
    emailSource: email === null ? null : "website",
    linkedinUrl: null,
    sourceUrl: page.url,
  };
}

export function checkFindings(findings: CompanyFindings, pages: PageText[]): CheckedFindings {
  const findPage = pageFinder(pages);
  return {
    facts: findings.facts.map((fact) => checkFact(fact, findPage(fact.sourceUrl))),
    contacts: findings.contacts.flatMap((contact) => {
      const checked = checkContact(contact, findPage(contact.sourceUrl));
      return checked === null ? [] : [checked];
    }),
  };
}
