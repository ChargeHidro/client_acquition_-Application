import type { Database } from "@caa/db";
import { totalScore } from "@caa/shared";
import type { Kysely } from "kysely";
import type { InvestigatedCompany } from "./research-services.ts";

interface SaveCompanyRequest {
  researchRunId: string;
  domain: string;
  company: InvestigatedCompany;
}

export async function saveInvestigatedCompany(
  db: Kysely<Database>,
  { researchRunId, domain, company }: SaveCompanyRequest,
): Promise<boolean> {
  return db.transaction().execute(async (trx) => {
    const inserted = await trx
      .insertInto("companies")
      .values({
        researchRunId,
        domain,
        name: company.name,
        website: company.website,
        industry: company.industry,
        location: company.location,
        sizeLabel: company.sizeLabel,
        summary: company.summary,
        likelyNeed: company.likelyNeed,
        totalScore: totalScore(company.score),
      })
      .onConflict((conflict) => conflict.column("domain").doNothing())
      .returning("id")
      .executeTakeFirst();
    if (!inserted) return false;

    const companyId = inserted.id;
    await trx
      .insertInto("scoreItems")
      .values(company.score.map((item) => ({ ...item, companyId })))
      .execute();
    if (company.evidence.length > 0) {
      await trx
        .insertInto("evidence")
        .values(company.evidence.map((item) => ({ ...item, companyId })))
        .execute();
    }
    if (company.contacts.length > 0) {
      await trx
        .insertInto("contacts")
        .values(company.contacts.map((contact) => ({ ...contact, companyId })))
        .execute();
    }
    if (company.channels.length > 0) {
      await trx
        .insertInto("companyChannels")
        .values(company.channels.map((channel) => ({ ...channel, companyId })))
        .onConflict((conflict) => conflict.columns(["companyId", "kind", "value"]).doNothing())
        .execute();
    }
    await trx
      .updateTable("researchRuns")
      .set((eb) => ({ companiesProcessed: eb("companiesProcessed", "+", 1) }))
      .where("id", "=", researchRunId)
      .execute();
    return true;
  });
}
