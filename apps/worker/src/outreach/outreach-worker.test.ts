import { createLogger } from "@caa/logger";
import { LINKEDIN_NOTE_MAX_CHARS } from "@caa/shared";
import type { Job } from "bullmq";
import type { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it } from "vitest";
import type { LlmAccess } from "../llm/language-model.ts";
import { useTestInfrastructure } from "../test/infrastructure.ts";
import { scriptedModel, textReply } from "../test/mock-model.ts";
import { fitLinkedInNote, hasForeignLink } from "./draft-writer.ts";
import { chooseRecipient } from "./outreach-context.ts";
import { createDraftingProcessor } from "./outreach-worker.ts";

const infrastructure = useTestInfrastructure("caa-test-outreach");
const logger = createLogger("outreach-test", "silent");
const PORTFOLIO = "https://rohit.example/work";

const firstMessages = {
  emailSubject: "Production tracking for Northwind",
  emailBody: `Dear Asha Rao, I saw that Northwind runs two plants in Manesar... Reply "no" and I will not write again.\nRohit\n${PORTFOLIO}`,
  linkedinNote: "Hello Asha, I build production tracking software for manufacturers in NCR.",
  whatsappMessage: "Hello Asha, this is Rohit, a software developer in Gurugram...",
};

async function seedCompany(withProfile = true): Promise<string> {
  const { db } = infrastructure;
  if (withProfile) {
    await db
      .insertInto("profile")
      .values({
        fullName: "Rohit",
        services: ["erp-crm"],
        portfolioLinks: [PORTFOLIO],
        hunterMinimumScore: 70,
        defaultCompanyCount: 5,
      })
      .execute();
  }
  const run = await db
    .insertInto("researchRuns")
    .values({
      industry: "Auto components",
      area: "Gurugram",
      service: "erp-crm",
      minimumProjectValueLakh: 2,
      companyCount: 5,
    })
    .returning("id")
    .executeTakeFirstOrThrow();
  const company = await db
    .insertInto("companies")
    .values({
      researchRunId: run.id,
      name: "Northwind",
      website: "https://northwind.example/",
      domain: "northwind.example",
      industry: "Auto components",
      location: "Manesar",
      sizeLabel: null,
      summary: "Makes castings.",
      likelyNeed: "Production tracking",
      totalScore: 70,
      draftStatus: "drafting",
    })
    .returning("id")
    .executeTakeFirstOrThrow();
  await db
    .insertInto("evidence")
    .values([
      {
        companyId: company.id,
        kind: "fact",
        statement: "Runs two plants in Manesar.",
        sourceUrl: "https://northwind.example/about",
        quote: "our two plants in Manesar",
        verified: true,
      },
      {
        companyId: company.id,
        kind: "fact",
        statement: "Uses SAP everywhere.",
        sourceUrl: "https://northwind.example/about",
        quote: "SAP",
        verified: false,
      },
    ])
    .execute();
  await db
    .insertInto("contacts")
    .values({
      companyId: company.id,
      name: "Asha Rao",
      title: "Managing Director",
      sourceUrl: "https://northwind.example/team",
    })
    .execute();
  return company.id;
}

function processorWith(model: MockLanguageModelV4) {
  const llm: LlmAccess = {
    openModel: () => Promise.resolve(model),
    asResearchError: (error) => error,
  };
  return createDraftingProcessor({ db: infrastructure.db, llm, logger });
}

function job(companyId: string, step = 0): Job {
  return { data: { companyId, step } } as unknown as Job;
}

async function companyState(companyId: string) {
  return infrastructure.db
    .selectFrom("companies")
    .select(["draftStatus", "draftError"])
    .where("id", "=", companyId)
    .executeTakeFirstOrThrow();
}

describe("outreach drafting", () => {
  it("writes email, LinkedIn and WhatsApp drafts from verified facts only", async () => {
    const companyId = await seedCompany();
    const model = scriptedModel([textReply(JSON.stringify(firstMessages))]);

    await processorWith(model)(job(companyId));

    const drafts = await infrastructure.db
      .selectFrom("outreachDrafts")
      .select(["channel", "subject", "status", "step"])
      .orderBy("channel")
      .execute();
    expect(drafts).toEqual([
      { channel: "email", subject: firstMessages.emailSubject, status: "draft", step: 0 },
      { channel: "linkedin", subject: null, status: "draft", step: 0 },
      { channel: "whatsapp", subject: null, status: "draft", step: 0 },
    ]);
    expect(await companyState(companyId)).toEqual({ draftStatus: "idle", draftError: null });
    const prompt = JSON.stringify(model.doGenerateCalls[0]?.prompt);
    expect(prompt).toContain("Runs two plants in Manesar.");
    expect(prompt).not.toContain("Uses SAP everywhere.");
    expect(prompt).toContain("Asha Rao, Managing Director");
  });

  it("includes the messages already sent when writing a follow-up", async () => {
    const companyId = await seedCompany();
    await infrastructure.db
      .insertInto("outreachDrafts")
      .values({
        companyId,
        step: 0,
        channel: "email",
        subject: "First subject",
        body: "The first email we sent.",
        status: "sent",
        sentAt: new Date(),
      })
      .execute();
    const model = scriptedModel([
      textReply(
        JSON.stringify({
          emailSubject: "Following up",
          emailBody: "A short follow-up.",
          whatsappMessage: "A short WhatsApp follow-up.",
        }),
      ),
    ]);

    await processorWith(model)(job(companyId, 1));

    expect(JSON.stringify(model.doGenerateCalls[0]?.prompt)).toContain("The first email we sent.");
    const steps = await infrastructure.db
      .selectFrom("outreachDrafts")
      .select(["step", "status"])
      .where("status", "=", "draft")
      .execute();
    expect(steps).toEqual([
      { step: 1, status: "draft" },
      { step: 1, status: "draft" },
    ]);
  });

  it("refuses drafts that contain links that are not yours", async () => {
    const companyId = await seedCompany();
    const model = scriptedModel([
      textReply(
        JSON.stringify({ ...firstMessages, whatsappMessage: "See https://spam.example/offer" }),
      ),
    ]);

    await processorWith(model)(job(companyId));

    expect(await companyState(companyId)).toEqual({
      draftStatus: "failed",
      draftError:
        "The draft included a link that is not yours or the company's, so it was not saved. Try again.",
    });
  });

  it("asks for a profile before drafting", async () => {
    const companyId = await seedCompany(false);

    await processorWith(scriptedModel([]))(job(companyId));

    expect((await companyState(companyId)).draftError).toBe(
      "Fill in your profile in Settings first, so the messages can be signed properly.",
    );
  });
});

describe("draft checks", () => {
  it.each([
    ["Visit https://rohit.example/work.", false],
    ["Visit https://rohit.example/work/", false],
    ["See https://northwind.example/", false],
    ["Click https://evil.example/x", true],
    ["No links here", false],
  ])("finds foreign links in %s: %s", (text, foreign) => {
    expect(hasForeignLink(text, [PORTFOLIO, "https://northwind.example/"])).toBe(foreign);
  });

  it("shortens long LinkedIn notes at a sentence end", () => {
    const sentence = "I build production software for manufacturers. ";
    const note = fitLinkedInNote(sentence.repeat(10));

    expect(note.length).toBeLessThanOrEqual(LINKEDIN_NOTE_MAX_CHARS);
    expect(note.endsWith(".")).toBe(true);
  });

  it("addresses the most senior named person", () => {
    expect(
      chooseRecipient([
        { name: "Ravi", title: "HR Manager" },
        { name: "Asha", title: "Managing Director" },
      ]),
    ).toEqual({ name: "Asha", title: "Managing Director" });
    expect(chooseRecipient([])).toBeNull();
  });
});
