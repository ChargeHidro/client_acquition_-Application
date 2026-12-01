import type { Company } from "@caa/shared";
import { describe, expect, it } from "vitest";
import { companyFixtures } from "../../api/mock/fixtures.ts";
import { bestLeads, reachableBy } from "./best-leads.ts";

const base = companyFixtures.find((company) => company.id === "company-tailspin");
if (base === undefined) throw new Error("fixture missing");

function withScore(company: Company, total: number): Company {
  let remaining = total;
  return {
    ...company,
    score: company.score.map((item) => {
      const points = Math.min(remaining, 25);
      remaining -= points;
      return { ...item, points };
    }),
  };
}

describe("best leads", () => {
  it("keeps reachable leads with a named person scoring 60 or more, best first", () => {
    const strong = { ...withScore(base, 85), id: "strong" };
    const fair = { ...withScore(base, 65), id: "fair" };
    const weak = { ...withScore(base, 55), id: "weak" };
    const nobodyNamed = { ...withScore(base, 90), id: "nobody", contacts: [] };
    const unreachable = {
      ...withScore(base, 90),
      id: "unreachable",
      channels: [],
      contacts: base.contacts.map((contact) => ({ ...contact, email: null, emailSource: null })),
    };

    expect(
      bestLeads([fair, weak, strong, nobodyNamed, unreachable]).map((company) => company.id),
    ).toEqual(["strong", "fair"]);
  });

  it("prefers mobile or WhatsApp as the way to reach them", () => {
    expect(reachableBy(base)).toBe("Mobile or WhatsApp");
    expect(reachableBy({ ...base, channels: [] })).toBe("Personal email");
  });
});
