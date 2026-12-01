import { createHash } from "node:crypto";
import type { ReadPageResult } from "@caa/mcp-web-reader";
import { ToolResultError } from "../tools/tool-errors.ts";
import type { ToolGateway } from "../tools/tool-gateway.ts";

export function page(url: string, text: string, links: string[] = []): ReadPageResult {
  return {
    url,
    status: 200,
    title: `Title of ${url}`,
    text,
    truncated: false,
    contentHash: createHash("sha256").update(text).digest("hex"),
    links: links.map((link) => ({ url: link, text: link })),
    emails: [],
    phones: [],
    profileLinks: [],
  };
}

export interface FakePageGateway extends ToolGateway {
  requestedUrls: string[];
}

export function fakePageGateway(pages: ReadPageResult[]): FakePageGateway {
  const byUrl = new Map(pages.map((found) => [found.url, found]));
  const requestedUrls: string[] = [];
  return {
    requestedUrls,
    call: (tool, input) => {
      const url = (input as { url: string }).url;
      requestedUrls.push(url);
      const found = byUrl.get(url);
      if (found === undefined) {
        return Promise.reject(new ToolResultError("The page answered with status 404"));
      }
      return Promise.resolve({
        output: tool.outputSchema.parse(found),
        captureId: `capture-${String(requestedUrls.length)}`,
        cached: false,
      });
    },
  };
}
