import type {
  CompanyChannelRow,
  CompanyRow,
  ContactRow,
  Database,
  EvidenceRow,
  ScoreItemRow,
} from "@caa/db";
import type { Company, ReviewStatus } from "@caa/shared";
import { companySchema, scoreCategories } from "@caa/shared";
import type { Kysely } from "kysely";

const COMPANY_LIST_LIMIT = 200;

interface CompanyDetails {
  scoreItems: ScoreItemRow[];
  evidence: EvidenceRow[];
  contacts: ContactRow[];
  channels: CompanyChannelRow[];
}

function groupByCompany<T extends { companyId: string }>(rows: T[]): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    groups.set(row.companyId, [...(groups.get(row.companyId) ?? []), row]);
  }
  return groups;
}

function categoryOrder(item: ScoreItemRow): number {
  return scoreCategories.findIndex((category) => category === item.category);
}

function toCompany(row: CompanyRow, details: CompanyDetails): Company {
  return companySchema.parse({
    id: row.id,
    researchRunId: row.researchRunId,
    name: row.name,
    website: row.website,
    industry: row.industry,
    location: row.location,
    sizeLabel: row.sizeLabel,
    summary: row.summary,
    likelyNeed: row.likelyNeed,
    reviewStatus: row.reviewStatus,
    score: details.scoreItems
      .toSorted((first, second) => categoryOrder(first) - categoryOrder(second))
      .map(({ category, points, reason }) => ({ category, points, reason })),
    evidence: details.evidence.map(({ id, kind, statement, sourceUrl, quote, verified }) => ({
      id,
      kind,
      statement,
      sourceUrl,
      quote,
      verified,
    })),
    contacts: details.contacts.map(
      ({ id, name, title, email, emailSource, linkedinUrl, sourceUrl }) => ({
        id,
        name,
        title,
        email,
        emailSource,
        linkedinUrl,
        sourceUrl,
      }),
    ),
    channels: details.channels.map(({ id, kind, value, sourceUrl }) => ({
      id,
      kind,
      value,
      sourceUrl,
    })),
    pipelineStage: row.pipelineStage,
    nextFollowUpAt: row.nextFollowUpAt?.toISOString() ?? null,
    researchedAt: row.researchedAt.toISOString(),
  });
}

async function withDetails(db: Kysely<Database>, rows: CompanyRow[]): Promise<Company[]> {
  if (rows.length === 0) return [];
  const companyIds = rows.map((row) => row.id);
  const [scoreItems, evidence, contacts, channels] = await Promise.all([
    db.selectFrom("scoreItems").selectAll().where("companyId", "in", companyIds).execute(),
    db
      .selectFrom("evidence")
      .selectAll()
      .where("companyId", "in", companyIds)
      .orderBy("createdAt")
      .orderBy("id")
      .execute(),
    db
      .selectFrom("contacts")
      .selectAll()
      .where("companyId", "in", companyIds)
      .orderBy("createdAt")
      .orderBy("id")
      .execute(),
    db
      .selectFrom("companyChannels")
      .selectAll()
      .where("companyId", "in", companyIds)
      .orderBy("createdAt")
      .orderBy("id")
      .execute(),
  ]);
  const scoreItemsByCompany = groupByCompany(scoreItems);
  const evidenceByCompany = groupByCompany(evidence);
  const contactsByCompany = groupByCompany(contacts);
  const channelsByCompany = groupByCompany(channels);

  return rows.map((row) =>
    toCompany(row, {
      scoreItems: scoreItemsByCompany.get(row.id) ?? [],
      evidence: evidenceByCompany.get(row.id) ?? [],
      contacts: contactsByCompany.get(row.id) ?? [],
      channels: channelsByCompany.get(row.id) ?? [],
    }),
  );
}

export async function listCompanies(
  db: Kysely<Database>,
  reviewStatus: ReviewStatus,
): Promise<Company[]> {
  const rows = await db
    .selectFrom("companies")
    .selectAll()
    .where("reviewStatus", "=", reviewStatus)
    .orderBy("totalScore", "desc")
    .orderBy("researchedAt", "desc")
    .limit(COMPANY_LIST_LIMIT)
    .execute();
  return withDetails(db, rows);
}

export async function listFollowUpsDue(db: Kysely<Database>, now: Date): Promise<Company[]> {
  const rows = await db
    .selectFrom("companies")
    .selectAll()
    .where("reviewStatus", "=", "kept")
    .where("nextFollowUpAt", "<=", now)
    .orderBy("nextFollowUpAt")
    .limit(COMPANY_LIST_LIMIT)
    .execute();
  return withDetails(db, rows);
}

export async function findCompany(db: Kysely<Database>, id: string): Promise<Company | null> {
  const row = await db.selectFrom("companies").selectAll().where("id", "=", id).executeTakeFirst();
  if (!row) return null;
  const [company] = await withDetails(db, [row]);
  return company ?? null;
}

export async function updateReviewStatus(
  db: Kysely<Database>,
  id: string,
  reviewStatus: ReviewStatus,
): Promise<Company | null> {
  const row = await db
    .updateTable("companies")
    .set({ reviewStatus })
    .where("id", "=", id)
    .returningAll()
    .executeTakeFirst();
  if (!row) return null;
  const [company] = await withDetails(db, [row]);
  return company ?? null;
}
