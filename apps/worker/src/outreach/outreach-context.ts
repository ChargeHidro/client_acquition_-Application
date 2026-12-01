import type { Database } from "@caa/db";
import type { Profile } from "@caa/shared";
import { profileSchema } from "@caa/shared";
import type { Kysely } from "kysely";
import { isSeniorTitle } from "../lib/decision-makers.ts";

export interface OutreachContact {
  name: string;
  title: string;
}

export interface SentMessage {
  step: number;
  channel: string;
  subject: string | null;
  body: string;
}

export interface OutreachContext {
  profile: Profile;
  company: {
    name: string;
    website: string;
    location: string;
    summary: string;
    likelyNeed: string;
  };
  verifiedFacts: string[];
  recipient: OutreachContact | null;
  sentMessages: SentMessage[];
}

export function chooseRecipient(contacts: OutreachContact[]): OutreachContact | null {
  return contacts.find((contact) => isSeniorTitle(contact.title)) ?? contacts[0] ?? null;
}

async function loadProfile(db: Kysely<Database>): Promise<Profile | null> {
  const row = await db.selectFrom("profile").selectAll().executeTakeFirst();
  if (!row) return null;
  return profileSchema.parse({
    fullName: row.fullName,
    businessName: row.businessName,
    positioning: row.positioning,
    offer: row.offer,
    services: row.services,
    portfolioLinks: row.portfolioLinks,
    hunterMinimumScore: row.hunterMinimumScore,
    defaultCompanyCount: row.defaultCompanyCount,
  });
}

export type OutreachContextResult =
  { found: true; context: OutreachContext } | { found: false; missing: "company" | "profile" };

export async function loadOutreachContext(
  db: Kysely<Database>,
  companyId: string,
): Promise<OutreachContextResult> {
  const company = await db
    .selectFrom("companies")
    .select(["name", "website", "location", "summary", "likelyNeed"])
    .where("id", "=", companyId)
    .executeTakeFirst();
  if (!company) return { found: false, missing: "company" };
  const profile = await loadProfile(db);
  if (!profile) return { found: false, missing: "profile" };
  const [facts, contacts, sent] = await Promise.all([
    db
      .selectFrom("evidence")
      .select("statement")
      .where("companyId", "=", companyId)
      .where("kind", "=", "fact")
      .where("verified", "=", true)
      .orderBy("createdAt")
      .execute(),
    db
      .selectFrom("contacts")
      .select(["name", "title"])
      .where("companyId", "=", companyId)
      .orderBy("createdAt")
      .execute(),
    db
      .selectFrom("outreachDrafts")
      .select(["step", "channel", "subject", "body"])
      .where("companyId", "=", companyId)
      .where("status", "=", "sent")
      .orderBy("step")
      .orderBy("sentAt")
      .execute(),
  ]);
  return {
    found: true,
    context: {
      profile,
      company,
      verifiedFacts: facts.map((fact) => fact.statement),
      recipient: chooseRecipient(contacts),
      sentMessages: sent,
    },
  };
}
