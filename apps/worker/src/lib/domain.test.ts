import { describe, expect, it } from "vitest";
import { domainOf, isForeignCountrySite, siteAddressOf } from "./domain.ts";

describe("domainOf", () => {
  it("returns the registrable domain in lower case", () => {
    expect(domainOf("https://WWW.Northwind.example./about?x=1")).toBe("northwind.example");
    expect(domainOf("https://careers.northwind.co.in/jobs")).toBe("northwind.co.in");
    expect(domainOf("http://shop.northwind.com")).toBe("northwind.com");
  });

  it("rejects text that is not a web address", () => {
    expect(domainOf("northwind")).toBeNull();
    expect(domainOf("mailto:sales@northwind.example")).toBeNull();
    expect(domainOf("http://192.168.1.1/")).toBeNull();
  });
});

describe("isForeignCountrySite", () => {
  it.each([
    ["aisan-ind.co.jp", true],
    ["bosch.de", true],
    ["northwind.co.uk", true],
    ["northwind.co.in", false],
    ["northwind.in", false],
    ["northwind.com", false],
    ["northwind.co", false],
    ["northwind.io", false],
    ["northwind.example", false],
  ])("treats %s as foreign: %s", (domain, foreign) => {
    expect(isForeignCountrySite(domain)).toBe(foreign);
  });
});

describe("siteAddressOf", () => {
  it("keeps the main host and drops the path", () => {
    expect(siteAddressOf("https://www.northwind.co.in/about-us")).toEqual({
      domain: "northwind.co.in",
      homepage: "https://www.northwind.co.in/",
    });
  });

  it("points subdomains at the company's main site", () => {
    expect(siteAddressOf("https://careers.contoso.com/jobs/1")).toEqual({
      domain: "contoso.com",
      homepage: "https://contoso.com/",
    });
  });
});
