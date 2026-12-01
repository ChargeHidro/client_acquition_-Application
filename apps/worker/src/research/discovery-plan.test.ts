import type { ResearchTarget } from "@caa/shared";
import { describe, expect, it } from "vitest";
import {
  areaNamesForMatching,
  businessKindsFor,
  candidatesFromPlaces,
  candidatesFromSearch,
  companyNameFrom,
  osmAreaNames,
  searchQueries,
  uniqueNewCandidates,
} from "./discovery-plan.ts";

const target: ResearchTarget = {
  industry: "Auto components",
  area: "Gurugram",
  service: "erp-crm",
  minimumProjectValueLakh: 5,
  companyCount: 10,
};

function result(title: string, url: string) {
  return { title, url, content: "", score: 0.5 };
}

describe("discovery plan", () => {
  it("searches the industrial areas first for companies that make things", () => {
    expect(searchQueries(target).map((query) => query.text)).toEqual([
      "Auto components manufacturer Pvt Ltd IMT Manesar",
      "Auto components manufacturer Pvt Ltd Udyog Vihar Gurugram",
      "Auto components manufacturer Pvt Ltd Sector 37 Gurugram",
      "Auto components manufacturer Pvt Ltd Pace City Gurugram",
      "Auto components manufacturer Pvt Ltd Gurugram",
      "Auto components company Gurugram contact us",
      "Auto components companies in Gurugram",
    ]);
  });

  it("takes turns between the cities of a region", () => {
    expect(
      searchQueries({ ...target, area: "Delhi NCR" })
        .slice(0, 4)
        .map((query) => query.text),
    ).toEqual([
      "Auto components manufacturer Pvt Ltd IMT Manesar",
      "Auto components manufacturer Pvt Ltd Sector 63 Noida",
      "Auto components manufacturer Pvt Ltd Okhla Industrial Area",
      "Auto components manufacturer Pvt Ltd Udyog Vihar Gurugram",
    ]);
  });

  it("searches the city itself for service businesses and unknown cities", () => {
    expect(
      searchQueries({ ...target, industry: "Freight forwarding", service: "logistics-fleet" }).map(
        (query) => query.text,
      ),
    ).toEqual([
      "Freight forwarding company Pvt Ltd Gurugram",
      "Freight forwarding company Gurugram contact us",
      "Freight forwarding companies in Gurugram",
    ]);
    expect(searchQueries({ ...target, area: "Rajkot" })[0]?.text).toBe(
      "Auto components manufacturer Pvt Ltd Aji GIDC Rajkot",
    );
    expect(searchQueries({ ...target, area: "Agartala" })[0]?.text).toBe(
      "Auto components manufacturer Pvt Ltd Agartala",
    );
  });

  it("sweeps the industry's hubs across India, one city at a time", () => {
    const autoParts = searchQueries({ ...target, area: "All India" });
    expect(autoParts.slice(0, 4)).toEqual([
      { text: "Auto components manufacturer Pvt Ltd Chakan MIDC", place: "Pune" },
      { text: "Auto components manufacturer Pvt Ltd Ambattur Industrial Estate", place: "Chennai" },
      { text: "Auto components manufacturer Pvt Ltd IMT Manesar", place: "Gurugram" },
      { text: "Auto components manufacturer Pvt Ltd Waluj MIDC Aurangabad", place: "Aurangabad" },
    ]);
    const textiles = searchQueries({ ...target, industry: "Garment exporters", area: "pan india" });
    expect(textiles.slice(0, 2).map((query) => query.place)).toEqual(["Tiruppur", "Surat"]);
    expect(textiles[0]?.text).toBe("Garment exporters manufacturer Pvt Ltd Tiruppur");
  });

  it("treats any Indian address as in the area for All India runs", () => {
    expect(areaNamesForMatching("All India")).toEqual(
      expect.arrayContaining(["india", "tiruppur"]),
    );
  });

  it.each([
    ["Auto components", "erp-crm", ["factory", "office"]],
    ["Freight forwarding", "logistics-fleet", ["logistics", "office"]],
    ["Multi-speciality hospitals", "hospital-education", ["healthcare", "education"]],
    ["Coaching institutes", "custom-software", ["education"]],
    ["Real estate", "custom-software", ["office"]],
  ])("picks map categories for %s / %s", (industry, service, kinds) => {
    expect(businessKindsFor({ ...target, industry, service } as ResearchTarget)).toEqual(kinds);
  });

  it("maps regions to the map areas they cover", () => {
    expect(osmAreaNames("Delhi NCR")).toEqual(["Gurugram", "Noida", "Delhi"]);
    expect(osmAreaNames(" Gurgaon ")).toEqual(["Gurugram"]);
    expect(osmAreaNames("Pune")).toEqual(["Pune"]);
  });

  it("matches old and new names of an area", () => {
    expect(areaNamesForMatching("Gurugram")).toEqual(["gurugram", "gurgaon"]);
    expect(areaNamesForMatching("Delhi NCR")).toEqual(
      expect.arrayContaining(["delhi ncr", "gurugram", "noida", "delhi", "gurgaon"]),
    );
    expect(areaNamesForMatching("Pune")).toEqual(["pune"]);
  });

  it.each([
    [
      "Products | Northwind Auto Components Pvt Ltd",
      "northwind.example",
      "Northwind Auto Components Pvt Ltd",
    ],
    ["Contoso Castings - Home", "contoso.example", "Contoso Castings"],
    ["Home", "fabrikam-plastics.example", "Fabrikam-plastics"],
    ["Precision gears for OEMs", "tailspin.example", "Precision gears for OEMs"],
    ["Contact JBM Group", "jbmgroup.com", "JBM Group"],
    ["Welcome To Rico", "ricoauto.com", "Rico"],
    [
      "OEM Automotive Components Manufacturer & Supplier| Anand Motor Products",
      "amp-india.com",
      "OEM Automotive Components Manufacturer & Supplier",
    ],
  ])("names %s as a company", (title, domain, name) => {
    expect(companyNameFrom(title, domain)).toBe(name);
  });

  it("turns search results into company homepages and skips the rest", () => {
    const candidates = candidatesFromSearch(
      [
        result("Northwind Auto | About", "https://www.northwind.example/about-us"),
        result("Top 10 auto parts makers in Gurugram", "https://blog.example/top-10"),
        result("Auto parts in Gurugram - Justdial", "https://www.justdial.com/Gurgaon/auto"),
        result("Contoso | Careers", "https://careers.contoso.example/jobs"),
        result("Aisan Industry", "https://www.aisan-ind.co.jp/"),
        result("Broken", "not a url"),
      ],
      "Gurugram",
    );

    expect(candidates).toEqual([
      {
        name: "Northwind Auto",
        website: "https://www.northwind.example/",
        domain: "northwind.example",
        location: "Gurugram",
      },
      {
        name: "Contoso",
        website: "https://contoso.example/",
        domain: "contoso.example",
        location: "Gurugram",
      },
    ]);
  });

  it("uses the map address as the location", () => {
    expect(
      candidatesFromPlaces(
        [
          {
            osmId: "node/1",
            name: "Fabrikam",
            website: "https://fabrikam.example/",
            address: "Sector 37, Gurugram",
          },
          { osmId: "node/2", name: "Wingtip", website: "https://wingtip.example/", address: null },
          {
            osmId: "node/3",
            name: "Listing",
            website: "https://www.indiamart.com/wingtip",
            address: null,
          },
        ],
        "Gurugram",
      ).map((candidate) => [candidate.name, candidate.location]),
    ).toEqual([
      ["Fabrikam", "Sector 37, Gurugram"],
      ["Wingtip", "Gurugram"],
    ]);
  });

  it("keeps the first candidate per domain and drops known ones", () => {
    const alpha = {
      name: "Alpha",
      website: "https://alpha.example/",
      domain: "alpha.example",
      location: "X",
    };
    const beta = { ...alpha, name: "Beta", domain: "beta.example" };

    expect(
      uniqueNewCandidates([alpha, { ...alpha, name: "Alpha 2" }, beta], new Set(["beta.example"])),
    ).toEqual([alpha]);
  });
});
