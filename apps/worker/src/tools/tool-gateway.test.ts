import { createHash } from "node:crypto";
import { createLogger } from "@caa/logger";
import type { Provider } from "@caa/shared";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { useTestInfrastructure } from "../test/infrastructure.ts";
import { createCreditGuard } from "./credit-guard.ts";
import {
  CreditLimitError,
  ToolFailedError,
  ToolNotAllowedError,
  ToolResultError,
} from "./tool-errors.ts";
import type { McpToolClient, McpToolResult, ToolDefinition } from "./tool-gateway.ts";
import { createToolGateway } from "./tool-gateway.ts";

const infrastructure = useTestInfrastructure("caa-test-gateway");

const SEARCH = "test.search";
const READ = "test.read";

const searchOutputSchema = z.object({ results: z.array(z.string()) });
const pageOutputSchema = z.object({ url: z.url(), text: z.string(), contentHash: z.string() });

type ScriptedAnswer = McpToolResult | Error | "hang";

function scriptedClient(answers: ScriptedAnswer[]) {
  const calls: { name: string; arguments: Record<string, unknown> }[] = [];
  const client: McpToolClient = {
    callTool: (params) => {
      calls.push(params);
      const answer = answers[Math.min(calls.length - 1, answers.length - 1)] ?? "hang";
      if (answer === "hang") return new Promise<McpToolResult>(() => undefined);
      return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
    },
  };
  return { client, calls };
}

function searchTool(
  client: McpToolClient,
  overrides: Partial<ToolDefinition<{ query: string }, z.infer<typeof searchOutputSchema>>> = {},
) {
  return {
    name: SEARCH,
    client,
    mcpToolName: "search",
    source: "tavily" as const,
    creditCost: 1,
    inputSchema: z.object({ query: z.string().min(1) }),
    outputSchema: searchOutputSchema,
    cacheTtlSeconds: 60,
    timeoutMs: 200,
    ...overrides,
  };
}

function readTool(client: McpToolClient) {
  return {
    name: READ,
    client,
    mcpToolName: "read_page",
    source: "web-reader" as const,
    creditCost: 0,
    inputSchema: z.object({ url: z.url() }),
    outputSchema: pageOutputSchema,
    cacheTtlSeconds: 60,
    timeoutMs: 200,
    capture: (page: z.infer<typeof pageOutputSchema>) => ({
      url: page.url,
      contentHash: page.contentHash,
      content: page.text,
    }),
  };
}

const limits: Record<Provider, number> = {
  gemini: 100,
  "google-places": 100,
  tavily: 2,
  hunter: 1,
};

function gateway() {
  const creditGuard = createCreditGuard({ ...infrastructure, monthlyLimits: limits });
  return createToolGateway({
    ...infrastructure,
    creditGuard,
    logger: createLogger("test", "silent"),
    retryDelayMs: 1,
  });
}

const context = { researchRunId: null, allowedTools: new Set([SEARCH, READ]) };

async function loggedCalls() {
  return infrastructure.db
    .selectFrom("toolCalls")
    .select(["provider", "tool", "credits", "outcome"])
    .orderBy("id")
    .execute();
}

const searchAnswer: McpToolResult = { structuredContent: { results: ["northwind.example"] } };

describe("tool gateway", () => {
  it("calls the tool, validates the answer and logs the credits", async () => {
    const { client, calls } = scriptedClient([searchAnswer]);

    const result = await gateway().call(searchTool(client), { query: "auto parts" }, context);

    expect(result).toEqual({
      output: { results: ["northwind.example"] },
      captureId: null,
      cached: false,
    });
    expect(calls).toEqual([{ name: "search", arguments: { query: "auto parts" } }]);
    expect(await loggedCalls()).toEqual([
      { provider: "tavily", tool: SEARCH, credits: 1, outcome: "success" },
    ]);
  });

  it("answers a repeated call from the cache without spending credits", async () => {
    const { client, calls } = scriptedClient([searchAnswer]);
    const tools = gateway();

    await tools.call(searchTool(client), { query: "auto parts" }, context);
    const repeated = await tools.call(searchTool(client), { query: "auto parts" }, context);

    expect(repeated.cached).toBe(true);
    expect(calls).toHaveLength(1);
    expect((await loggedCalls()).map((call) => [call.outcome, call.credits])).toEqual([
      ["success", 1],
      ["cached", 0],
    ]);
  });

  it("refuses a tool that is not allowed in this step", async () => {
    const { client, calls } = scriptedClient([searchAnswer]);

    await expect(
      gateway().call(searchTool(client), { query: "x" }, { ...context, allowedTools: new Set() }),
    ).rejects.toBeInstanceOf(ToolNotAllowedError);
    expect(calls).toHaveLength(0);
    expect((await loggedCalls())[0]?.outcome).toBe("blocked");
  });

  it("refuses invalid input without calling the tool", async () => {
    const { client, calls } = scriptedClient([searchAnswer]);

    await expect(gateway().call(searchTool(client), { query: "" }, context)).rejects.toBeInstanceOf(
      ToolFailedError,
    );
    expect(calls).toHaveLength(0);
  });

  it("stops at the monthly credit limit before calling the provider", async () => {
    const { client, calls } = scriptedClient([searchAnswer]);
    const tools = gateway();
    const uncached = searchTool(client, { cacheTtlSeconds: null });

    await tools.call(uncached, { query: "a" }, context);
    await tools.call(uncached, { query: "b" }, context);
    const third = tools.call(uncached, { query: "c" }, context);

    await expect(third).rejects.toBeInstanceOf(CreditLimitError);
    await expect(third).rejects.toThrow("The monthly Tavily limit is reached");
    expect(calls).toHaveLength(2);
    expect((await loggedCalls()).map((call) => call.outcome)).toEqual([
      "success",
      "success",
      "blocked",
    ]);
  });

  it("passes a tool's own error to the agent, without retrying or charging", async () => {
    const { client, calls } = scriptedClient([
      { isError: true, content: [{ type: "text", text: "robots.txt does not allow it" }] },
    ]);
    const tools = gateway();

    await expect(tools.call(searchTool(client), { query: "x" }, context)).rejects.toEqual(
      new ToolResultError("robots.txt does not allow it"),
    );
    expect(calls).toHaveLength(1);
    expect(await loggedCalls()).toEqual([
      { provider: "tavily", tool: SEARCH, credits: 0, outcome: "failure" },
    ]);
    const { client: next } = scriptedClient([searchAnswer]);
    await tools.call(searchTool(next), { query: "y" }, context);
    await tools.call(searchTool(next), { query: "z" }, context);
  });

  it("retries a crashed call once, then refunds and reports the failure", async () => {
    const { client, calls } = scriptedClient([new Error("pipe closed")]);

    await expect(gateway().call(searchTool(client), { query: "x" }, context)).rejects.toThrow(
      `${SEARCH} could not be reached`,
    );
    expect(calls).toHaveLength(2);
    expect((await loggedCalls()).map((call) => [call.outcome, call.credits])).toEqual([
      ["failure", 0],
    ]);
  });

  it("recovers when the retry succeeds", async () => {
    const { client, calls } = scriptedClient([new Error("pipe closed"), searchAnswer]);

    const result = await gateway().call(searchTool(client), { query: "x" }, context);

    expect(result.output.results).toEqual(["northwind.example"]);
    expect(calls).toHaveLength(2);
  });

  it("gives up on a tool that never answers", async () => {
    const { client } = scriptedClient(["hang"]);

    await expect(gateway().call(searchTool(client), { query: "x" }, context)).rejects.toThrow(
      /could not be reached/,
    );
  });

  it("rejects an answer with the wrong shape", async () => {
    const { client } = scriptedClient([{ structuredContent: { results: "not a list" } }]);

    await expect(gateway().call(searchTool(client), { query: "x" }, context)).rejects.toThrow(
      `${SEARCH} returned an unexpected result`,
    );
  });

  it("saves the page that was read and reuses it for a cached read", async () => {
    const text = "We run two plants in Manesar.";
    const page = {
      url: "https://northwind.example/about",
      text,
      contentHash: createHash("sha256").update(text).digest("hex"),
    };
    const { client } = scriptedClient([{ structuredContent: page }]);
    const tools = gateway();

    const first = await tools.call(readTool(client), { url: page.url }, context);
    const second = await tools.call(readTool(client), { url: page.url }, context);
    const captures = await infrastructure.db.selectFrom("pageCaptures").selectAll().execute();

    expect(first.captureId).not.toBeNull();
    expect(second.captureId).toBe(first.captureId);
    expect(captures).toHaveLength(1);
    expect(captures[0]).toMatchObject({ url: page.url, content: text });
    expect((await loggedCalls()).map((call) => [call.provider, call.credits])).toEqual([
      ["web-reader", 0],
      ["web-reader", 0],
    ]);
  });
});
