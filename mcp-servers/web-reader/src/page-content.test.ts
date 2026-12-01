import { describe, expect, it } from "vitest";
import { extractPageContent } from "./page-content.ts";

const pageUrl = new URL("https://www.northwind.example/about");

const html = `<!doctype html>
<html>
  <head>
    <title>  About   Northwind &amp; Sons </title>
    <style>.hero { color: red; }</style>
    <script>window.secret = "ignore me";</script>
  </head>
  <body>
    <nav><a href="/">Home</a> <a href="/careers#open">Careers</a> <a href="/careers">Jobs</a></nav>
    <h1>Northwind Auto Components</h1>
    <p>We run <strong>two plants</strong> in Manesar
       and supply 4 OEMs.</p>
    <noscript>Enable JavaScript</noscript>
    <svg><text>logo text</text></svg>
    <p>Write to <a href="mailto:Sales@Northwind.example?subject=Hi">our sales team</a>
       or hr@northwind.example. Retina logo: logo@2x.png</p>
    <a href="https://northwind.example/contact">Contact</a>
    <a href="https://partner.example/home">Partner</a>
    <a href="javascript:void(0)">Menu</a>
    <a href="/about">About again</a>
  </body>
</html>`;

describe("extractPageContent", () => {
  const content = extractPageContent(html, pageUrl);

  it("reads the title with entities decoded", () => {
    expect(content.title).toBe("About Northwind & Sons");
  });

  it("keeps readable text on separate lines and drops code and noise", () => {
    expect(content.text).toContain("Northwind Auto Components\n");
    expect(content.text).toContain("We run two plants in Manesar and supply 4 OEMs.");
    expect(content.text).not.toContain("ignore me");
    expect(content.text).not.toContain("color: red");
    expect(content.text).not.toContain("Enable JavaScript");
    expect(content.text).not.toContain("logo text");
  });

  it("lists same-site links once, without fragments, the page itself or other sites", () => {
    expect(content.links).toEqual([
      { url: "https://www.northwind.example/", text: "Home" },
      { url: "https://www.northwind.example/careers", text: "Careers" },
      { url: "https://northwind.example/contact", text: "Contact" },
    ]);
  });

  it("collects published emails from mailto links and text", () => {
    expect(content.emails).toEqual(["sales@northwind.example", "hr@northwind.example"]);
  });

  it("handles a page without a title or body", () => {
    expect(extractPageContent("<p>Just text</p>", pageUrl)).toEqual({
      title: null,
      text: "Just text",
      links: [],
      emails: [],
      phones: [],
      profileLinks: [],
    });
  });
});
