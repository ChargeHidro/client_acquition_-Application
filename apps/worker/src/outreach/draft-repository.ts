import type { Database } from "@caa/db";
import { stepLabel } from "@caa/shared";
import type { Kysely } from "kysely";
import type { WrittenDraft } from "./draft-writer.ts";

export async function saveDrafts(
  db: Kysely<Database>,
  companyId: string,
  step: number,
  drafts: WrittenDraft[],
): Promise<void> {
  await db.transaction().execute(async (trx) => {
    await trx
      .deleteFrom("outreachDrafts")
      .where("companyId", "=", companyId)
      .where("step", "=", step)
      .where("status", "=", "draft")
      .execute();
    await trx
      .insertInto("outreachDrafts")
      .values(drafts.map((draft) => ({ ...draft, companyId, step })))
      .execute();
    await trx
      .updateTable("companies")
      .set({ draftStatus: "idle", draftError: null })
      .where("id", "=", companyId)
      .execute();
    await trx
      .insertInto("leadActivities")
      .values({ companyId, kind: "drafts-created", body: `Drafted ${stepLabel(step)}` })
      .execute();
  });
}

export async function failDrafting(
  db: Kysely<Database>,
  companyId: string,
  message: string,
): Promise<void> {
  await db
    .updateTable("companies")
    .set({ draftStatus: "failed", draftError: message })
    .where("id", "=", companyId)
    .execute();
}
