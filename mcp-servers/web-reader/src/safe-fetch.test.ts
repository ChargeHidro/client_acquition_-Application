import type { Server } from "node:http";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { gzipSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FetchRefusedError, createSafeFetcher, guardedLookup } from "./safe-fetch.ts";

const USER_AGENT = "ClientAcquisitionAgent/0.1";
const PAGE = "<html><head><title>Local</title></head><body><p>Hello</p></body></html>";

let server: Server;
let baseUrl: string;
const seenUserAgents: string[] = [];

beforeAll(async () => {
  server = createServer((request, response) => {
    seenUserAgents.push(request.headers["user-agent"] ?? "");
    switch (request.url) {
      case "/page":
        response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        response.end(PAGE);
        return;
      case "/redirect":
        response.writeHead(302, { Location: "/page" });
        response.end();
        return;
      case "/loop":
        response.writeHead(302, { Location: "/loop" });
        response.end();
        return;
      case "/big":
        response.writeHead(200, { "Content-Type": "text/plain" });
        response.end("x".repeat(5000));
        return;
      case "/gzip":
        response.writeHead(200, { "Content-Type": "text/html", "Content-Encoding": "gzip" });
        response.end(gzipSync(PAGE));
        return;
      case "/latin1":
        response.writeHead(200, { "Content-Type": "text/plain; charset=iso-8859-1" });
        response.end(Buffer.from([0x63, 0x61, 0x66, 0xe9]));
        return;
      default:
        return;
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${String(port)}`;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => {
    server.close(() => {
      resolve();
    });
  });
});

const localFetch = createSafeFetcher({
  timeoutMs: 500,
  maxBytes: 1000,
  maxRedirects: 3,
  userAgent: USER_AGENT,
  allowPrivateAddresses: true,
});

const guardedFetch = createSafeFetcher({
  timeoutMs: 2000,
  maxBytes: 1000,
  maxRedirects: 3,
  userAgent: USER_AGENT,
});

describe("safe fetcher against a local test server", () => {
  it("reads a page and identifies itself", async () => {
    const response = await localFetch(`${baseUrl}/page`);

    expect(response).toMatchObject({ status: 200, body: PAGE, truncated: false });
    expect(seenUserAgents).toContain(USER_AGENT);
  });

  it("follows redirects and reports the final address", async () => {
    const response = await localFetch(`${baseUrl}/redirect`);

    expect(response.url).toBe(`${baseUrl}/page`);
    expect(response.body).toBe(PAGE);
  });

  it("stops after too many redirects", async () => {
    await expect(localFetch(`${baseUrl}/loop`)).rejects.toThrow(/too many times/);
  });

  it("cuts off a page that is too large", async () => {
    const response = await localFetch(`${baseUrl}/big`);

    expect(response.body).toHaveLength(1000);
    expect(response.truncated).toBe(true);
  });

  it("decompresses gzip and decodes the declared charset", async () => {
    expect((await localFetch(`${baseUrl}/gzip`)).body).toBe(PAGE);
    expect((await localFetch(`${baseUrl}/latin1`)).body).toBe("café");
  });

  it("gives up on a server that never answers", async () => {
    await expect(localFetch(`${baseUrl}/never`)).rejects.toThrow();
  });
});

describe("safe fetcher guard", () => {
  it.each([
    ["a private IP address", "http://127.0.0.1/page"],
    ["the cloud metadata address", "http://169.254.169.254/latest/meta-data"],
    ["an IPv6 loopback", "http://[::1]/page"],
    ["a non-standard port", "http://example.com:8080/"],
    ["another protocol", "ftp://example.com/file"],
    ["credentials in the address", "http://user:secret@example.com/"],
  ])("refuses %s", async (_case, address) => {
    await expect(guardedFetch(address)).rejects.toBeInstanceOf(FetchRefusedError);
  });

  it.each(["http://localhost/page", "http://printer.local/", "http://db.internal/"])(
    "refuses the local network name in %s",
    async (address) => {
      await expect(guardedFetch(address)).rejects.toThrow(/local network name/);
    },
  );

  it("refuses at DNS time a name that resolves to a private address", async () => {
    const error = await new Promise<unknown>((resolve) => {
      guardedLookup("localhost", {}, (lookupError) => {
        resolve(lookupError);
      });
    });

    expect(error).toBeInstanceOf(FetchRefusedError);
    expect(String(error)).toMatch(/does not resolve to a public address/);
  });
});
