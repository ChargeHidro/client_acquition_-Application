import type { ResearchTarget } from "@caa/shared";
import { totalScore } from "@caa/shared";
import { describe, expect, it } from "vitest";
import { candidate } from "../../test/fake-services.ts";
import { sampleFindings } from "../../test/findings.ts";
import { useTestInfrastructure } from "../../test/infrastructure.ts";
import { savePageCapture } from "../../tools/tool-records.ts";
import { saveInvestigatedCompany } from "../company-repository.ts";
import type { CompanyAgent } from "./company-agent.ts";
import type { CompanyFindings } from "./company-findings.ts";
import { createAgentInvestigator } from "./agent-investigator.ts";

const infrastructure = useTestInfrastructure("caa-test-investigator");

const HOME = "https://northwind.example/";
const ABOUT = "https://northwind.example/about";
const TEAM = "https://northwind.example/team";
const company = candidate("Northwind");
const target: ResearchTarget = {
  industry: "Auto components",
  area: "Gurugram",
  service: "erp-crm",
  minimumProjectValueLakh: 3,
  companyCount: 5,
};

async function capture(url: string, content: string): Promise<string> {
  return savePageCapture(infrastructure.db, {
    url,
    contentHash: url.length.toString(16).padStart(64, "0"),
    content,
  });
}

async function investigate(findings: CompanyFindings) {
  const pagesRead = [
    {
      url: HOME,
      captureId: await capture(HOME, "Northwind Castings, Gurugram"),
      emails: [],
      phones: [],
      profileLinks: [],
    },
    {
      url: ABOUT,
      captureId: await capture(ABOUT, "We run our two plants in Manesar with 250 employees."),
      emails: ["sales@northwind.example"],
      phones: ["+911244567890"],
      profileLinks: [],
    },
    {
      url: TEAM,
      captureId: await capture(TEAM, "Asha Rao, Managing Director"),
      emails: [],
      phones: [],
      profileLinks: [],
    },
  ];
  const agent: CompanyAgent = {
    investigate: () => Promise.resolve({ findings, pagesRead, modelSteps: 2 }),
  };
  const investigator = createAgentInvestigator({ db: infrastructure.db, agent });
  return investigator.investigate({ candidate: company, target, researchRunId: null });
}

const findings = sampleFindings({
  facts: [
    {
      statement: "Northwind is based in Gurugram.",
      quote: "Northwind Castings, Gurugram",
      sourceUrl: HOME,
      supports: "businessRelevance",
    },
    {
      statement: "Northwind runs two plants.",
      quote: "our two plants in Manesar",
      sourceUrl: ABOUT,
      supports: "softwareRequirement",
    },
    {
      statement: "Northwind uses SAP.",
      quote: "we run SAP in every plant",
      sourceUrl: ABOUT,
      supports: "softwareRequirement",
    },
    {
      statement: "Northwind has 250 employees.",
      quote: "250 employees",
      sourceUrl: ABOUT,
      supports: "budgetSuitability",
    },
  ],
  contacts: [
    { name: "Asha Rao", title: "Managing Director", email: null, sourceUrl: TEAM },
    { name: "Vikram Singh", title: "CEO", email: "vikram@northwind.example", sourceUrl: TEAM },
  ],
});

describe("agent investigator", () => {
  it("turns the agent's findings into a verified, scored company", async () => {
    const result = await investigate(findings);

    expect(result).toMatchObject({
      name: "Northwind Castings Pvt Ltd",
      website: HOME,
      industry: "Auto components",
      location: "Manesar, Haryana",
      sizeLabel: "250 employees",
    });
    expect(result.evidence.map((item) => [item.kind, item.verified])).toEqual([
      ["fact", true],
      ["fact", true],
      ["fact", false],
      ["fact", true],
      ["estimate", false],
      ["unknown", false],
    ]);
    expect(result.evidence[4]?.statement).toBe(
      "Probably plans production in spreadsheets. (Based on: No software is mentioned.)",
    );
    expect(result.contacts.map((contact) => contact.name)).toEqual(["Asha Rao"]);
    expect(totalScore(result.score)).toBe(20 + 10 + 0 + 10 + 15);
  });

  it("produces rows the database accepts", async () => {
    const result = await investigate(findings);
    const run = await infrastructure.db
      .insertInto("researchRuns")
      .values({
        industry: target.industry,
        area: target.area,
        service: target.service,
        minimumProjectValueLakh: target.minimumProjectValueLakh,
        companyCount: target.companyCount,
        status: "running",
      })
      .returning("id")
      .executeTakeFirstOrThrow();

    const saved = await saveInvestigatedCompany(infrastructure.db, {
      researchRunId: run.id,
      domain: company.domain,
      company: result,
    });

    expect(saved).toBe(true);
    const evidence = await infrastructure.db
      .selectFrom("evidence")
      .select(["kind", "verified", "pageCaptureId"])
      .where("kind", "=", "fact")
      .execute();
    expect(evidence.filter((item) => item.verified && item.pageCaptureId !== null)).toHaveLength(3);
    const channels = await infrastructure.db
      .selectFrom("companyChannels")
      .select(["kind", "value"])
      .orderBy("kind")
      .execute();
    expect(channels).toEqual([
      { kind: "email", value: "sales@northwind.example" },
      { kind: "phone", value: "+911244567890" },
    ]);
  });
});
