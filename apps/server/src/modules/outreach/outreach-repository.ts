import type { Database, LeadActivityRow, OutreachDraftRow } from "@caa/db";
import type { DraftUpdate, OutreachState, PipelineStage } from "@caa/shared";
import {
  STAGES_WITHOUT_FOLLOW_UP,
  nextFollowUpAt,
  outreachChannelLabels,
  outreachStateSchema,
  outreachChannelSchema,
  pipelineStageLabels,
  pipelineStageSchema,
  stepLabel,
} from "@caa/shared";
import type { Kysely, Transaction } from "kysely";

type ActivityKind = "note" | "stage-changed" | "message-sent";

export type DraftChange = "updated" | "missing" | "already-sent";

function toDraft(row: OutreachDraftRow) {
  return {
    id: row.id,
    step: row.step,
    channel: row.channel,
    subject: row.subject,
    body: row.body,
    status: row.status,
    sentAt: row.sentAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

function toActivity(row: LeadActivityRow) {
  return {
    id: row.id,
    kind: row.kind,
    body: row.body,
    createdAt: row.createdAt.toISOString(),
  };
}

async function addActivity(
  db: Kysely<Database> | Transaction<Database>,
  companyId: string,
  kind: ActivityKind,
  body: string,
): Promise<void> {
  await db.insertInto("leadActivities").values({ companyId, kind, body }).execute();
}

export async function getOutreachState(
  db: Kysely<Database>,
  companyId: string,
): Promise<OutreachState | null> {
  const company = await db
    .selectFrom("companies")
    .select(["draftStatus", "draftError"])
    .where("id", "=", companyId)
    .executeTakeFirst();
  if (!company) return null;
  const [drafts, activities] = await Promise.all([
    db
      .selectFrom("outreachDrafts")
      .selectAll()
      .where("companyId", "=", companyId)
      .orderBy("step", "desc")
      .orderBy("createdAt", "desc")
      .orderBy("channel")
      .execute(),
    db
      .selectFrom("leadActivities")
      .selectAll()
      .where("companyId", "=", companyId)
      .orderBy("createdAt", "desc")
      .orderBy("id")
      .execute(),
  ]);
  return outreachStateSchema.parse({
    draftStatus: company.draftStatus,
    draftError: company.draftError,
    drafts: drafts.map(toDraft),
    activities: activities.map(toActivity),
  });
}

export async function startDrafting(db: Kysely<Database>, companyId: string): Promise<boolean> {
  const result = await db
    .updateTable("companies")
    .set({ draftStatus: "drafting", draftError: null })
    .where("id", "=", companyId)
    .where("draftStatus", "!=", "drafting")
    .executeTakeFirst();
  return result.numUpdatedRows > 0n;
}

export async function markDraftingFailed(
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

export async function updateDraft(
  db: Kysely<Database>,
  companyId: string,
  draftId: string,
  update: DraftUpdate,
): Promise<DraftChange> {
  const draft = await db
    .selectFrom("outreachDrafts")
    .select(["status", "channel"])
    .where("id", "=", draftId)
    .where("companyId", "=", companyId)
    .executeTakeFirst();
  if (!draft) return "missing";
  if (draft.status === "sent") return "already-sent";
  await db
    .updateTable("outreachDrafts")
    .set({
      subject: draft.channel === "email" ? (update.subject ?? "") : null,
      body: update.body,
      updatedAt: new Date(),
    })
    .where("id", "=", draftId)
    .execute();
  return "updated";
}

export async function markDraftSent(
  db: Kysely<Database>,
  companyId: string,
  draftId: string,
  sentAt: Date,
): Promise<DraftChange> {
  return db.transaction().execute(async (trx) => {
    const draft = await trx
      .selectFrom("outreachDrafts")
      .select(["status", "step", "channel"])
      .where("id", "=", draftId)
      .where("companyId", "=", companyId)
      .executeTakeFirst();
    if (!draft) return "missing";
    if (draft.status === "sent") return "already-sent";
    const company = await trx
      .selectFrom("companies")
      .select("pipelineStage")
      .where("id", "=", companyId)
      .executeTakeFirstOrThrow();
    const stage = pipelineStageSchema.parse(company.pipelineStage);
    const keepsFollowingUp = !STAGES_WITHOUT_FOLLOW_UP.includes(stage);

    await trx
      .updateTable("outreachDrafts")
      .set({ status: "sent", sentAt, updatedAt: sentAt })
      .where("id", "=", draftId)
      .execute();
    await trx
      .updateTable("companies")
      .set({
        pipelineStage: stage === "new" ? "contacted" : stage,
        nextFollowUpAt: keepsFollowingUp ? nextFollowUpAt(draft.step, sentAt) : null,
      })
      .where("id", "=", companyId)
      .execute();
    const channel = outreachChannelLabels[outreachChannelSchema.parse(draft.channel)];
    await addActivity(trx, companyId, "message-sent", `Sent ${channel} (${stepLabel(draft.step)})`);
    return "updated";
  });
}

export async function setPipelineStage(
  db: Kysely<Database>,
  companyId: string,
  stage: PipelineStage,
): Promise<boolean> {
  return db.transaction().execute(async (trx) => {
    const company = await trx
      .selectFrom("companies")
      .select("pipelineStage")
      .where("id", "=", companyId)
      .executeTakeFirst();
    if (!company) return false;
    const previous = pipelineStageSchema.parse(company.pipelineStage);
    if (previous === stage) return true;
    await trx
      .updateTable("companies")
      .set({
        pipelineStage: stage,
        ...(STAGES_WITHOUT_FOLLOW_UP.includes(stage) && { nextFollowUpAt: null }),
      })
      .where("id", "=", companyId)
      .execute();
    await addActivity(
      trx,
      companyId,
      "stage-changed",
      `Moved from ${pipelineStageLabels[previous]} to ${pipelineStageLabels[stage]}`,
    );
    return true;
  });
}

export async function addNote(
  db: Kysely<Database>,
  companyId: string,
  body: string,
): Promise<boolean> {
  const exists = await db
    .selectFrom("companies")
    .select("id")
    .where("id", "=", companyId)
    .executeTakeFirst();
  if (!exists) return false;
  await addActivity(db, companyId, "note", body);
  return true;
}
