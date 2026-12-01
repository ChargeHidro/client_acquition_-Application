import type { ResearchTarget, ScoreCategory } from "@caa/shared";
import { totalScore } from "@caa/shared";
import { describe, expect, it } from "vitest";
import { sampleFindings } from "../../test/findings.ts";
import type { FoundChannel, FoundContact } from "../research-services.ts";
import type { CompanyFindings } from "./company-findings.ts";
import type { CheckedFact } from "./fact-verification.ts";
import { scoreLead } from "./lead-scoring.ts";

const target: ResearchTarget = {
  industry: "Auto components",
  area: "Gurugram",
  service: "erp-crm",
  minimumProjectValueLakh: 3,
  companyCount: 5,
};

function checked(
  supports: ScoreCategory,
  verified = true,
  quote = "A quoted sentence",
): CheckedFact {
  return {
    statement: "A fact",
    quote,
    sourceUrl: "https://northwind.example/about",
    supports,
    verified,
    pageCaptureId: verified ? "capture-1" : null,
  };
}

const director: FoundContact = {
  name: "Asha Rao",
  title: "Managing Director",
  email: null,
  emailSource: null,
  linkedinUrl: null,
  sourceUrl: "https://northwind.example/team",
};

function score(
  facts: CheckedFact[],
  contacts: FoundContact[] = [],
  findings: Partial<CompanyFindings> = {},
  channels: FoundChannel[] = [],
) {
  const result = scoreLead({
    findings: sampleFindings(findings),
    facts,
    contacts,
    channels,
    target,
  });
  return {
    total: totalScore(result),
    points: Object.fromEntries(result.map((item) => [item.category, item.points])),
    reasons: Object.fromEntries(result.map((item) => [item.category, item.reason])),
  };
}

describe("lead scoring", () => {
  it("scores a well-evidenced mid-size company in the target area highly", () => {
    const result = score(
      [
        checked("businessRelevance"),
        checked("businessRelevance", true, "Plot 7, Udyog Vihar, Gurgaon"),
        checked("softwareRequirement"),
        checked("softwareRequirement"),
        checked("softwareRequirement"),
        checked("buyingSignals"),
        checked("buyingSignals"),
        checked("budgetSuitability"),
      ],
      [{ ...director, email: "asha@northwind.example", emailSource: "website" }],
    );

    expect(result.points).toEqual({
      businessRelevance: 25,
      softwareRequirement: 25,
      buyingSignals: 15,
      decisionMaker: 15,
      budgetSuitability: 15,
    });
    expect(result.total).toBe(95);
    expect(result.reasons.businessRelevance).toBe(
      "2 verified facts about what the company does; the website confirms it is in Gurugram.",
    );
  });

  it("ignores facts whose quotes could not be verified", () => {
    const result = score([
      checked("softwareRequirement", false),
      checked("buyingSignals", false),
      checked("businessRelevance", false, "Gurugram office"),
    ]);

    expect(result.points).toMatchObject({
      businessRelevance: 5,
      softwareRequirement: 0,
      buyingSignals: 0,
    });
    expect(result.reasons.softwareRequirement).toBe(
      "No verified facts about work that software could improve.",
    );
  });

  it("gives named decision-makers points, more when they can be reached directly", () => {
    const mobile = {
      kind: "phone" as const,
      value: "+919811012345",
      sourceUrl: "https://n.example/",
    };
    const office = {
      kind: "phone" as const,
      value: "+911244567890",
      sourceUrl: "https://n.example/",
    };
    const whatsapp = {
      kind: "whatsapp" as const,
      value: "https://wa.me/919811012345",
      sourceUrl: "https://n.example/",
    };
    const manager = { ...director, title: "Plant Manager" };

    expect(score([]).points.decisionMaker).toBe(0);
    expect(score([], [director]).points.decisionMaker).toBe(10);
    expect(score([], [director], {}, [office]).points.decisionMaker).toBe(10);
    expect(score([], [director], {}, [mobile]).points.decisionMaker).toBe(15);
    expect(score([], [director], {}, [whatsapp]).points.decisionMaker).toBe(15);
    expect(score([], [manager], {}, [mobile]).points.decisionMaker).toBe(10);
    expect(score([], [director]).reasons.decisionMaker).toBe(
      "Named on the website: Asha Rao (Managing Director). No personal email or mobile number is published.",
    );
    expect(score([], [director], {}, [mobile]).reasons.decisionMaker).toBe(
      "Named on the website: Asha Rao (Managing Director). A mobile or WhatsApp number is published.",
    );
  });

  it.each([
    ["small", true, 15],
    ["medium", false, 7],
    ["large", true, 8],
    ["enterprise", true, 2],
    ["micro", true, 5],
    ["unknown", false, 7],
  ] as const)(
    "rates a %s company (size confirmed: %s) at %i budget points",
    (sizeBand, confirmed, points) => {
      const facts = confirmed ? [checked("budgetSuitability")] : [];

      expect(score(facts, [], { sizeBand }).points.budgetSuitability).toBe(points);
    },
  );

  it("scores websites that are not companies at zero", () => {
    const result = score([checked("businessRelevance")], [director], {
      organizationType: "industry-association",
    });

    expect(result.total).toBe(0);
    expect(result.reasons.businessRelevance).toBe(
      "The website belongs to an industry association, not a company that would buy a project.",
    );
  });
});
