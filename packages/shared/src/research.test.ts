import { describe, expect, it } from "vitest";
import { MAX_COMPANIES_PER_RUN, researchTargetSchema } from "./research.ts";

const validTarget = {
  industry: "Manufacturing",
  area: "Delhi NCR",
  service: "erp-crm",
  minimumProjectValueLakh: 5,
  companyCount: 20,
};

describe("researchTargetSchema", () => {
  it("accepts a valid target and trims text", () => {
    const result = researchTargetSchema.parse({ ...validTarget, industry: "  Manufacturing  " });

    expect(result.industry).toBe("Manufacturing");
  });

  it("rejects an unknown service", () => {
    expect(researchTargetSchema.safeParse({ ...validTarget, service: "crypto" }).success).toBe(
      false,
    );
  });

  it("rejects more companies than one run allows", () => {
    const result = researchTargetSchema.safeParse({
      ...validTarget,
      companyCount: MAX_COMPANIES_PER_RUN + 1,
    });

    expect(result.success).toBe(false);
  });

  it("rejects fractional and missing numbers", () => {
    expect(
      researchTargetSchema.safeParse({ ...validTarget, minimumProjectValueLakh: 2.5 }).success,
    ).toBe(false);
    expect(
      researchTargetSchema.safeParse({ ...validTarget, companyCount: Number.NaN }).success,
    ).toBe(false);
  });

  it("rejects blank industry and area", () => {
    const result = researchTargetSchema.safeParse({ ...validTarget, industry: " ", area: "" });

    expect(result.success).toBe(false);
  });
});
