import type { Database } from "@caa/db";
import type { ReviewStatus } from "@caa/shared";
import { scoreCategories, scoreCategoryMaxPoints } from "@caa/shared";
import type { Kysely } from "kysely";

export async function insertResearchRun(db: Kysely<Database>): Promise<string> {
  const run = await db
    .insertInto("researchRuns")
    .values({
      industry: "Manufacturing",
      area: "Delhi NCR",
      service: "erp-crm",
      minimumProjectValueLakh: 5,
      companyCount: 20,
    })
    .returning("id")
    .executeTakeFirstOrThrow();
  return run.id;
}

function splitScore(totalScore: number) {
  let remaining = totalScore;
  return scoreCategories.map((category) => {
    const points = Math.min(remaining, scoreCategoryMaxPoints[category]);
    remaining -= points;
    return { category, points, reason: `Reason for ${category}` };
  });
}

interface CompanySeed {
  researchRunId: string;
  name: string;
  totalScore: number;
  reviewStatus?: ReviewStatus;
  contactNames?: string[];
}

export async function insertCompany(
  db: Kysely<Database>,
  { researchRunId, name, totalScore, reviewStatus = "pending", contactNames = [] }: CompanySeed,
): Promise<string> {
  const domain = `${name.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")}.example`;
  const company = await db
    .insertInto("companies")
    .values({
      researchRunId,
      name,
      website: `https://${domain}`,
      domain,
      industry: "Manufacturing",
      location: "Manesar, Haryana",
      sizeLabel: null,
      summary: `${name} makes auto parts.`,
      likelyNeed: "Production tracking",
      reviewStatus,
      totalScore,
    })
    .returning("id")
    .executeTakeFirstOrThrow();

  await db
    .insertInto("scoreItems")
    .values(splitScore(totalScore).map((item) => ({ ...item, companyId: company.id })))
    .execute();
  await db
    .insertInto("evidence")
    .values([
      {
        companyId: company.id,
        kind: "fact",
        statement: "Runs two plants.",
        sourceUrl: `https://${domain}/about`,
        quote: "our two plants in Manesar",
        verified: true,
      },
      { companyId: company.id, kind: "unknown", statement: "Budget is not known." },
    ])
    .execute();
  if (contactNames.length > 0) {
    await db
      .insertInto("contacts")
      .values(
        contactNames.map((contactName) => ({
          companyId: company.id,
          name: contactName,
          title: "Director",
          email: null,
          emailSource: null,
          linkedinUrl: null,
          sourceUrl: `https://${domain}/team`,
        })),
      )
      .execute();
  }
  return company.id;
}

export async function insertToolCall(
  db: Kysely<Database>,
  provider: string,
  credits: number,
  createdAt = new Date(),
): Promise<void> {
  await db
    .insertInto("toolCalls")
    .values({ provider, tool: "search", credits, outcome: "success", durationMs: 120, createdAt })
    .execute();
}
