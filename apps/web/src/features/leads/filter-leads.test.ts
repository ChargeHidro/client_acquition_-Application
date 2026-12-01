import { describe, expect, it } from "vitest";
import { companyFixtures } from "../../api/mock/fixtures.ts";
import { ALL_PRIORITIES, filterLeads } from "./filter-leads.ts";

function namesOf(filtered: { name: string }[]) {
  return filtered.map((company) => company.name);
}

describe("filterLeads", () => {
  it("returns everything with no filters", () => {
    expect(filterLeads(companyFixtures, { priority: ALL_PRIORITIES, query: "  " })).toHaveLength(
      companyFixtures.length,
    );
  });

  it("matches the priority class of the total score", () => {
    const highPriority = filterLeads(companyFixtures, { priority: "high", query: "" });

    expect(namesOf(highPriority)).toEqual([
      "Northwind Auto Components Pvt Ltd",
      "Tailspin Electricals",
    ]);
  });

  it("searches name, location, industry and contacts case-insensitively", () => {
    expect(namesOf(filterLeads(companyFixtures, { priority: "all", query: "NOIDA" }))).toEqual([
      "Fabrikam Plastics & Packaging",
    ]);
    expect(namesOf(filterLeads(companyFixtures, { priority: "all", query: "sunita" }))).toEqual([
      "Contoso Precision Castings",
    ]);
  });
});
