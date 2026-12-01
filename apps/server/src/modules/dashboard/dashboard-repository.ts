import type { Database } from "@caa/db";
import type { DashboardSummary } from "@caa/shared";
import { HIGH_PRIORITY_MIN_SCORE } from "@caa/shared";
import type { Kysely } from "kysely";
import { sql } from "kysely";

export async function getDashboardSummary(db: Kysely<Database>): Promise<DashboardSummary> {
  const [companyCounts, contactCounts] = await Promise.all([
    db
      .selectFrom("companies")
      .select([
        sql<number>`count(*)::int`.as("companiesResearched"),
        sql<number>`(count(*) FILTER (WHERE review_status = 'pending'))::int`.as("awaitingReview"),
        sql<number>`(count(*) FILTER (
          WHERE review_status <> 'rejected' AND total_score >= ${HIGH_PRIORITY_MIN_SCORE}
        ))::int`.as("highPriorityLeads"),
        sql<number>`(count(*) FILTER (WHERE review_status = 'kept'))::int`.as("keptLeads"),
        sql<number>`(count(*) FILTER (
          WHERE review_status = 'kept' AND next_follow_up_at <= now()
        ))::int`.as("followUpsDue"),
      ])
      .executeTakeFirstOrThrow(),
    db
      .selectFrom("contacts")
      .innerJoin("companies", "companies.id", "contacts.companyId")
      .where("companies.reviewStatus", "<>", "rejected")
      .select(sql<number>`count(*)::int`.as("decisionMakersFound"))
      .executeTakeFirstOrThrow(),
  ]);
  return { ...companyCounts, ...contactCounts };
}
