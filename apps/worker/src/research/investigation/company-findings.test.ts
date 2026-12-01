import { describe, expect, it } from "vitest";
import { sampleFindings } from "../../test/findings.ts";
import { MAX_FACTS, companyFindingsSchema, trimFindings } from "./company-findings.ts";

describe("company findings schema", () => {
  it("accepts a complete report", () => {
    expect(companyFindingsSchema.parse(sampleFindings())).toEqual(sampleFindings());
  });

  it.each([
    ["a fact without a quote", { facts: [{ ...sampleFindings().facts[0], quote: "" }] }],
    [
      "a fact whose source is not a web address",
      { facts: [{ ...sampleFindings().facts[0], sourceUrl: "about page" }] },
    ],
    [
      "a fact for an unknown assessment part",
      { facts: [{ ...sampleFindings().facts[0], supports: "vibes" }] },
    ],
    ["an unknown organization type", { organizationType: "startup" }],
    ["an unknown size band", { sizeBand: "huge" }],
    [
      "a contact found on a non-web source",
      { contacts: [{ ...sampleFindings().contacts[0], sourceUrl: "javascript:alert(1)" }] },
    ],
  ])("rejects %s", (_label, overrides) => {
    expect(companyFindingsSchema.safeParse({ ...sampleFindings(), ...overrides }).success).toBe(
      false,
    );
  });

  it("keeps only the allowed number of facts", () => {
    const fact = sampleFindings().facts[0];
    if (fact === undefined) throw new Error("sample has a fact");
    const findings = sampleFindings({ facts: Array.from({ length: 20 }, () => fact) });

    expect(trimFindings(findings).facts).toHaveLength(MAX_FACTS);
  });
});
