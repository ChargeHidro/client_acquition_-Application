import type { LookupAddress, LookupAllOptions, LookupOneOptions } from "node:dns";
import { lookup as dnsLookup } from "node:dns";
import type { IncomingMessage } from "node:http";
import http from "node:http";
import https from "node:https";
import { isIP } from "node:net";
import type { Readable } from "node:stream";
import zlib from "node:zlib";
import { isPublicAddress } from "./address-guard.ts";

const ALLOWED_PORTS = new Set(["", "80", "443"]);
const LOCAL_HOSTNAME = /(^|\.)(localhost|local|internal|home\.arpa)$/i;

export class FetchRefusedError extends Error {
  override name = "FetchRefusedError";
}

export interface FetchLimits {
  timeoutMs: number;
  maxBytes: number;
  maxRedirects: number;
  userAgent: string;
  allowPrivateAddresses?: boolean;
}

export interface FetchedResponse {
  url: string;
  status: number;
  contentType: string;
  body: string;
  truncated: boolean;
}

export type Fetcher = (url: string) => Promise<FetchedResponse>;

type LookupCallback = (
  error: NodeJS.ErrnoException | null,
  address: string | LookupAddress[],
  family?: number,
) => void;

export function guardedLookup(
  hostname: string,
  options: LookupOneOptions | LookupAllOptions,
  callback: LookupCallback,
): void {
  dnsLookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) {
      callback(error, []);
      return;
    }
    const refused = addresses.find((entry) => !isPublicAddress(entry.address));
    const first = addresses[0];
    if (refused !== undefined || first === undefined) {
      callback(new FetchRefusedError(`${hostname} does not resolve to a public address`), []);
      return;
    }
    if (options.all === true) {
      callback(null, addresses);
      return;
    }
    callback(null, first.address, first.family);
  });
}

function hostnameWithoutBrackets(url: URL): string {
  return url.hostname.replace(/^\[|\]$/g, "");
}

function assertFetchable(url: URL, allowPrivateAddresses: boolean): void {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new FetchRefusedError("Only http and https pages can be read");
  }
  if (url.username !== "" || url.password !== "") {
    throw new FetchRefusedError("Addresses with credentials are not allowed");
  }
  if (allowPrivateAddresses) return;
  if (!ALLOWED_PORTS.has(url.port)) {
    throw new FetchRefusedError("Only the standard web ports are allowed");
  }
  const host = hostnameWithoutBrackets(url);
  if (LOCAL_HOSTNAME.test(host)) {
    throw new FetchRefusedError(`${host} is a local network name`);
  }
  if (isIP(host) !== 0 && !isPublicAddress(host)) {
    throw new FetchRefusedError(`${host} is not a public address`);
  }
}

function decodedStream(response: IncomingMessage): Readable {
  const encoding = (response.headers["content-encoding"] ?? "").toLowerCase().trim();
  if (encoding === "gzip" || encoding === "x-gzip") return response.pipe(zlib.createGunzip());
  if (encoding === "deflate") return response.pipe(zlib.createInflate());
  if (encoding === "br") return response.pipe(zlib.createBrotliDecompress());
  return response;
}

function charsetOf(contentType: string): string {
  const match = /charset=["']?([\w-]+)/i.exec(contentType);
  return match?.[1]?.toLowerCase() ?? "utf-8";
}

function decodeText(bytes: Buffer, contentType: string): string {
  try {
    return new TextDecoder(charsetOf(contentType)).decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}

interface BodyResult {
  bytes: Buffer;
  truncated: boolean;
}

function readBody(response: IncomingMessage, maxBytes: number): Promise<BodyResult> {
  return new Promise((resolve, reject) => {
    const stream = decodedStream(response);
    const chunks: Buffer[] = [];
    let size = 0;
    let finished = false;
    const finish = (truncated: boolean) => {
      if (finished) return;
      finished = true;
      resolve({ bytes: Buffer.concat(chunks).subarray(0, maxBytes), truncated });
    };
    stream.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
      size += chunk.length;
      if (size >= maxBytes) {
        finish(true);
        response.destroy();
      }
    });
    stream.on("end", () => {
      finish(false);
    });
    stream.on("error", (error) => {
      if (!finished) reject(error);
    });
  });
}

type Hop = { redirectTo: string } | { response: FetchedResponse };

function requestOnce(url: URL, limits: FetchLimits): Promise<Hop> {
  const client = url.protocol === "https:" ? https : http;
  return new Promise((resolve, reject) => {
    const request = client.request(
      url,
      {
        method: "GET",
        headers: {
          "User-Agent": limits.userAgent,
          Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1",
          "Accept-Encoding": "gzip, deflate, br",
          "Accept-Language": "en-IN,en;q=0.9",
        },
        ...(limits.allowPrivateAddresses === true ? {} : { lookup: guardedLookup }),
        signal: AbortSignal.timeout(limits.timeoutMs),
      },
      (response) => {
        const status = response.statusCode ?? 0;
        const location = response.headers.location;
        if (status >= 300 && status < 400 && location !== undefined) {
          response.resume();
          resolve({ redirectTo: location });
          return;
        }
        const contentType = response.headers["content-type"] ?? "";
        readBody(response, limits.maxBytes).then(({ bytes, truncated }) => {
          resolve({
            response: {
              url: url.toString(),
              status,
              contentType,
              body: decodeText(bytes, contentType),
              truncated,
            },
          });
        }, reject);
      },
    );
    request.on("error", reject);
    request.end();
  });
}

export function assertPublicWebAddress(url: URL): void {
  assertFetchable(url, false);
}

export function createSafeFetcher(limits: FetchLimits): Fetcher {
  return async (address) => {
    let url = new URL(address);
    for (let redirects = 0; redirects <= limits.maxRedirects; redirects += 1) {
      assertFetchable(url, limits.allowPrivateAddresses === true);
      const hop = await requestOnce(url, limits);
      if ("response" in hop) return hop.response;
      if (!URL.canParse(hop.redirectTo, url)) {
        throw new FetchRefusedError("The page redirected to an invalid address");
      }
      url = new URL(hop.redirectTo, url);
    }
    throw new FetchRefusedError("The page redirected too many times");
  };
}
