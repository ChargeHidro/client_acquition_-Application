import { describe, expect, it } from "vitest";
import { pickPages } from "./page-picker.ts";

const HOME = "https://www.northwind.example/";

function link(path: string, text = "") {
  return { url: `https://www.northwind.example${path}`, text };
}

describe("page picker", () => {
  it("picks one page per topic in order of usefulness", () => {
    const links = [
      link("/contact-us", "Contact"),
      link("/news", "Latest news"),
      link("/careers", "Careers"),
      link("/our-team", "Leadership"),
      link("/products/brakes", "Brakes"),
      link("/products/clutches", "Clutches"),
      link("/about-us", "About"),
    ];

    expect(pickPages(links, HOME, "northwind.example", 4)).toEqual([
      link("/about-us").url,
      link("/products/brakes").url,
      link("/our-team").url,
      link("/contact-us").url,
    ]);
  });

  it("matches link text when the address says nothing", () => {
    expect(pickPages([link("/page?id=7", "Who we are")], HOME, "northwind.example", 4)).toEqual([
      link("/page?id=7").url,
    ]);
  });

  it("skips the homepage, files, other sites and repeats", () => {
    const links = [
      link("/", "Home"),
      link("/#about", "About"),
      link("/brochure-products.pdf", "Products brochure"),
      { url: "https://other.example/about", text: "About" },
      link("/company-profile", "Company profile"),
      link("/company-profile#history", "History"),
    ];

    expect(pickPages(links, HOME, "northwind.example", 4)).toEqual([link("/company-profile").url]);
  });
});
