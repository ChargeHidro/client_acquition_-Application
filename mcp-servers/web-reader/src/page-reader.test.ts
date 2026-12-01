import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { PageReaderOptions } from "./page-reader.ts";
import { ReadPageError, createPageReader } from "./page-reader.ts";
import type { RobotsPolicy } from "./robots.ts";
import type { FetchedResponse } from "./safe-fetch.ts";
import { FetchRefusedError } from "./safe-fetch.ts";

const HTML =
  "<html><head><title>Northwind</title></head><body><p>Two plants in Manesar.</p></body></html>";

function htmlResponse(url: string, overrides: Partial<FetchedResponse> = {}): FetchedResponse {
  return { url, status: 200, contentType: "text/html", body: HTML, truncated: false, ...overrides };
}

const allowAll: RobotsPolicy = { isAllowed: () => Promise.resolve(true) };

function readerWith(options: Partial<PageReaderOptions> = {}) {
  const fetched: string[] = [];
  const waits: number[] = [];
  const read = createPageReader({
    fetcher: (url) => {
      fetched.push(url);
      return Promise.resolve(htmlResponse(url));
    },
    robots: allowAll,
    wait: (milliseconds) => {
      waits.push(milliseconds);
      return Promise.resolve();
    },
    now: () => 0,
    ...options,
  });
  return { read, fetched, waits };
}

describe("page reader", () => {
  it("returns the readable page with a fingerprint of its text", async () => {
    const { read } = readerWith();

    const page = await read("https://northwind.example/about");

    expect(page).toMatchObject({
      url: "https://northwind.example/about",
      status: 200,
      title: "Northwind",
      text: "Two plants in Manesar.",
      truncated: false,
    });
    expect(page.contentHash).toBe(
      createHash("sha256").update("Two plants in Manesar.").digest("hex"),
    );
  });

  it.each([
    "https://www.linkedin.com/company/northwind",
    "https://www.google.co.in/search?q=northwind",
    "https://maps.google.com/place",
    "https://dir.indiamart.com/delhi/auto-parts.html",
    "https://www.justdial.com/Delhi/Auto-Parts",
  ])("refuses the platform page %s without fetching it", async (address) => {
    const { read, fetched } = readerWith();

    await expect(read(address)).rejects.toThrow(/platform rules/);
    expect(fetched).toEqual([]);
  });

  it("does not block ordinary sites with similar names", async () => {
    const { read } = readerWith();

    await expect(read("https://googleplex-parts.example/")).resolves.toBeDefined();
  });

  it("refuses pages that robots.txt disallows", async () => {
    const { read, fetched } = readerWith({ robots: { isAllowed: () => Promise.resolve(false) } });

    await expect(read("https://northwind.example/private")).rejects.toThrow(/robots.txt/);
    expect(fetched).toEqual([]);
  });

  it("refuses non-public addresses before asking robots.txt or fetching", async () => {
    const robotsChecked: string[] = [];
    const { read, fetched } = readerWith({
      robots: {
        isAllowed: (url) => {
          robotsChecked.push(url.toString());
          return Promise.resolve(true);
        },
      },
    });

    await expect(read("http://169.254.169.254/latest/meta-data/")).rejects.toThrow(
      "169.254.169.254 is not a public address",
    );
    expect(robotsChecked).toEqual([]);
    expect(fetched).toEqual([]);
  });

  it("refuses error pages and files that are not web pages", async () => {
    const notFound = readerWith({
      fetcher: (url) => Promise.resolve(htmlResponse(url, { status: 404 })),
    });
    const pdf = readerWith({
      fetcher: (url) => Promise.resolve(htmlResponse(url, { contentType: "application/pdf" })),
    });

    await expect(notFound.read("https://northwind.example/x")).rejects.toThrow(/status 404/);
    await expect(pdf.read("https://northwind.example/x.pdf")).rejects.toThrow(/not a web page/);
  });

  it("turns a refused or failed fetch into a readable error", async () => {
    const refused = readerWith({
      fetcher: () => Promise.reject(new FetchRefusedError("10.0.0.1 is not a public address")),
    });
    const failed = readerWith({ fetcher: () => Promise.reject(new Error("ECONNRESET")) });

    await expect(refused.read("https://northwind.example/")).rejects.toThrow(/not a public/);
    await expect(failed.read("https://northwind.example/")).rejects.toThrow(
      "Could not load northwind.example",
    );
    await expect(failed.read("https://northwind.example/")).rejects.toBeInstanceOf(ReadPageError);
  });

  it("checks the rules again after a redirect to another site", async () => {
    const { read } = readerWith({
      fetcher: () => Promise.resolve(htmlResponse("https://www.linkedin.com/company/x")),
    });

    await expect(read("https://northwind.example/linkedin")).rejects.toThrow(/platform rules/);
  });

  it("cuts long text and says so", async () => {
    const { read } = readerWith({ maxTextChars: 10 });

    const page = await read("https://northwind.example/");

    expect(page.text).toBe("Two plants");
    expect(page.truncated).toBe(true);
  });

  it("waits between requests to the same site but not to different sites", async () => {
    const { read, waits } = readerWith({ minHostIntervalMs: 1000 });

    await read("https://northwind.example/a");
    await read("https://northwind.example/b");
    await read("https://contoso.example/");

    expect(waits).toEqual([1000]);
  });
});
