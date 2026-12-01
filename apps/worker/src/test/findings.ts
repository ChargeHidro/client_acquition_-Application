import type { CompanyFindings } from "../research/investigation/company-findings.ts";

export function sampleFindings(overrides: Partial<CompanyFindings> = {}): CompanyFindings {
  return {
    companyName: "Northwind Castings Pvt Ltd",
    organizationType: "company",
    summary: "Northwind makes aluminium castings for two-wheelers.",
    location: "Manesar, Haryana",
    sizeLabel: "250 employees",
    sizeBand: "medium",
    likelyNeed: "Production planning across its two plants",
    facts: [
      {
        statement: "Northwind runs two plants.",
        quote: "our two plants in Manesar",
        sourceUrl: "https://northwind.example/about",
        supports: "softwareRequirement",
      },
    ],
    estimates: [
      {
        statement: "Probably plans production in spreadsheets.",
        basis: "No software is mentioned.",
        supports: "softwareRequirement",
      },
    ],
    unknowns: ["Which ERP they use, if any"],
    contacts: [
      {
        name: "Asha Rao",
        title: "Managing Director",
        email: null,
        sourceUrl: "https://northwind.example/team",
      },
    ],
    ...overrides,
  };
}
