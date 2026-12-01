import { parse } from "node-html-parser";
import { describe, expect, it } from "vitest";
import { profileLinks, publishedPhones } from "./contact-details.ts";

const pageUrl = new URL("https://www.northwind.example/contact");

function phonesIn(html: string): string[] {
  const root = parse(html);
  return publishedPhones(root, root.structuredText);
}

describe("published phones", () => {
  it("reads Indian numbers in common written forms", () => {
    expect(
      phonesIn(`
        <p>Phone: 0124-4567890</p>
        <p>Mobile +91 98110 12345</p>
        <p>+91-9811012345 (same number again)</p>
        <p>Call us 98765 43210</p>
        <a href="tel:+911244567891">Office</a>
      `),
    ).toEqual(["+911244567891", "+911244567890", "+919811012345", "+919876543210"]);
  });

  it("ignores digit runs that are not phone numbers", () => {
    expect(
      phonesIn(`
        <p>GSTIN 06AABCN1234F1Z5, CIN U34300HR2001PTC012345</p>
        <p>Founded 1998. Plot 201, Sector 6, IMT Manesar 122050.</p>
        <p>Turnover 1234567890 rupees</p>
        <p>Phone: 0000000000</p>
      `),
    ).toEqual([]);
  });
});

describe("profile links", () => {
  it("keeps the company's LinkedIn and WhatsApp links", () => {
    const root = parse(`
      <a href="https://www.linkedin.com/company/northwind-castings/?trk=footer">LinkedIn</a>
      <a href="https://linkedin.com/feed/">Feed</a>
      <a href="https://wa.me/919811012345?text=Hi">WhatsApp</a>
      <a href="https://facebook.com/northwind">Facebook</a>
      <a href="/about">About</a>
    `);

    expect(profileLinks(root, pageUrl)).toEqual([
      "https://www.linkedin.com/company/northwind-castings/",
      "https://wa.me/919811012345?text=Hi",
    ]);
  });
});
