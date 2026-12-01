import { FOLLOW_UP_DAYS_AFTER_STEP, companySchema, outreachStateSchema } from "@caa/shared";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { bodyOf, errorOf } from "../../test/response-body.ts";
import { insertCompany, insertResearchRun } from "../../test/seed.ts";
import { useTestContext } from "../../test/test-context.ts";

const context = useTestContext();
const DAY_MS = 24 * 60 * 60 * 1000;
const MISSING_ID = "00000000-0000-4000-8000-000000000000";

async function keptCompany(): Promise<string> {
  const researchRunId = await insertResearchRun(context.db);
  return insertCompany(context.db, {
    researchRunId,
    name: "Northwind",
    totalScore: 75,
    reviewStatus: "kept",
  });
}

async function insertDraft(companyId: string, step = 0, channel = "email") {
  const draft = await context.db
    .insertInto("outreachDrafts")
    .values({
      companyId,
      step,
      channel,
      subject: channel === "email" ? "Production tracking for Northwind" : null,
      body: "Hello Asha, ...",
    })
    .returning("id")
    .executeTakeFirstOrThrow();
  return draft.id;
}

function outreachPath(companyId: string): string {
  return `/api/companies/${companyId}/outreach`;
}

async function companyRow(companyId: string) {
  return context.db
    .selectFrom("companies")
    .select(["pipelineStage", "nextFollowUpAt", "draftStatus"])
    .where("id", "=", companyId)
    .executeTakeFirstOrThrow();
}

describe("outreach API", () => {
  it("starts with no drafts and no history", async () => {
    const companyId = await keptCompany();

    const response = await context.api().get(outreachPath(companyId)).expect(200);

    expect(bodyOf(outreachStateSchema, response)).toEqual({
      draftStatus: "idle",
      draftError: null,
      drafts: [],
      activities: [],
    });
  });

  it("queues drafting once and refuses a second request while it runs", async () => {
    const companyId = await keptCompany();

    const first = await context
      .api()
      .post(`${outreachPath(companyId)}/drafts`)
      .send({ step: 0 })
      .expect(202);
    const second = await context
      .api()
      .post(`${outreachPath(companyId)}/drafts`)
      .send({ step: 0 })
      .expect(409);

    expect(bodyOf(outreachStateSchema, first).draftStatus).toBe("drafting");
    expect(errorOf(second).message).toBe("Messages are already being drafted for this lead.");
    expect(context.outreachQueue.jobs).toEqual([{ companyId, step: 0 }]);
  });

  it("marks drafting as failed when the queue is down", async () => {
    const companyId = await keptCompany();
    context.outreachQueue.failNextEnqueue();

    await context
      .api()
      .post(`${outreachPath(companyId)}/drafts`)
      .send({ step: 0 })
      .expect(503);

    expect((await companyRow(companyId)).draftStatus).toBe("failed");
  });

  it("saves edits to a draft", async () => {
    const companyId = await keptCompany();
    const draftId = await insertDraft(companyId);

    const response = await context
      .api()
      .patch(`${outreachPath(companyId)}/drafts/${draftId}`)
      .send({ subject: "New subject", body: "New body" })
      .expect(200);

    expect(bodyOf(outreachStateSchema, response).drafts[0]).toMatchObject({
      subject: "New subject",
      body: "New body",
      status: "draft",
    });
  });

  it("marks a first message sent, moves the lead to Contacted and plans a follow-up", async () => {
    const companyId = await keptCompany();
    const draftId = await insertDraft(companyId);
    const before = Date.now();

    const response = await context
      .api()
      .post(`${outreachPath(companyId)}/drafts/${draftId}/sent`)
      .expect(200);

    const state = bodyOf(outreachStateSchema, response);
    expect(state.drafts[0]?.status).toBe("sent");
    expect(state.activities.map((activity) => activity.body)).toEqual([
      "Sent Email (First message)",
    ]);
    const company = await companyRow(companyId);
    expect(company.pipelineStage).toBe("contacted");
    const daysUntilFollowUp = ((company.nextFollowUpAt?.getTime() ?? 0) - before) / DAY_MS;
    expect(Math.round(daysUntilFollowUp)).toBe(FOLLOW_UP_DAYS_AFTER_STEP[0]);
  });

  it("stops planning follow-ups after the last one", async () => {
    const companyId = await keptCompany();
    const draftId = await insertDraft(companyId, 3);

    await context
      .api()
      .post(`${outreachPath(companyId)}/drafts/${draftId}/sent`)
      .expect(200);

    expect((await companyRow(companyId)).nextFollowUpAt).toBeNull();
  });

  it("refuses to edit or resend a message already sent", async () => {
    const companyId = await keptCompany();
    const draftId = await insertDraft(companyId);
    await context
      .api()
      .post(`${outreachPath(companyId)}/drafts/${draftId}/sent`)
      .expect(200);

    await context
      .api()
      .post(`${outreachPath(companyId)}/drafts/${draftId}/sent`)
      .expect(409);
    await context
      .api()
      .patch(`${outreachPath(companyId)}/drafts/${draftId}`)
      .send({ subject: "x", body: "y" })
      .expect(409);
  });

  it("records notes and stage changes, and clears follow-ups once they reply", async () => {
    const companyId = await keptCompany();
    const draftId = await insertDraft(companyId);
    await context
      .api()
      .post(`${outreachPath(companyId)}/drafts/${draftId}/sent`)
      .expect(200);

    await context
      .api()
      .post(`${outreachPath(companyId)}/notes`)
      .send({ body: "Called, asked to email the MD." })
      .expect(201);
    const stage = await context
      .api()
      .patch(`/api/companies/${companyId}/pipeline-stage`)
      .send({ stage: "replied" })
      .expect(200);

    expect(bodyOf(companySchema, stage)).toMatchObject({
      pipelineStage: "replied",
      nextFollowUpAt: null,
    });
    const state = await context.api().get(outreachPath(companyId)).expect(200);
    expect(bodyOf(outreachStateSchema, state).activities.map((activity) => activity.kind)).toEqual([
      "stage-changed",
      "note",
      "message-sent",
    ]);
  });

  it("lists leads whose follow-up is due", async () => {
    const companyId = await keptCompany();
    await context.db
      .updateTable("companies")
      .set({ nextFollowUpAt: new Date(Date.now() - DAY_MS), pipelineStage: "contacted" })
      .where("id", "=", companyId)
      .execute();

    const response = await context.api().get("/api/companies/follow-ups-due").expect(200);

    expect(bodyOf(z.array(companySchema), response).map((company) => company.id)).toEqual([
      companyId,
    ]);
  });

  it("answers 404 for unknown companies and drafts", async () => {
    const companyId = await keptCompany();

    await context.api().get(outreachPath(MISSING_ID)).expect(404);
    await context.api().get(outreachPath("not-a-uuid")).expect(404);
    await context
      .api()
      .post(`${outreachPath(companyId)}/drafts/${MISSING_ID}/sent`)
      .expect(404);
  });
});
