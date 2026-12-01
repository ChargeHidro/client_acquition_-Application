import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import type { Database } from "@caa/db";
import type { Logger } from "@caa/logger";
import type { Provider, ToolSource } from "@caa/shared";
import { providerLabels, providers } from "@caa/shared";
import type { Redis } from "ioredis";
import type { Kysely } from "kysely";
import type { z } from "zod";
import type { CreditGuard } from "./credit-guard.ts";
import {
  CreditLimitError,
  ToolFailedError,
  ToolNotAllowedError,
  ToolResultError,
} from "./tool-errors.ts";
import type { PageCaptureInput, ToolOutcome } from "./tool-records.ts";
import { recordToolCall, savePageCapture } from "./tool-records.ts";

const CALL_ATTEMPTS = 2;
const DEFAULT_RETRY_DELAY_MS = 500;

export interface McpToolResult {
  isError?: boolean | undefined;
  content?: unknown;
  structuredContent?: unknown;
}

export interface McpToolClient {
  callTool: (
    params: { name: string; arguments: Record<string, unknown> },
    options: { timeout: number },
  ) => Promise<McpToolResult>;
}

export interface ToolDefinition<Input extends Record<string, unknown>, Output> {
  name: string;
  client: McpToolClient;
  mcpToolName: string;
  source: ToolSource;
  creditCost: number;
  inputSchema: z.ZodType<Input>;
  outputSchema: z.ZodType<Output>;
  cacheTtlSeconds: number | null;
  timeoutMs: number;
  capture?: (output: Output) => PageCaptureInput;
}

export interface ToolCallContext {
  researchRunId: string | null;
  allowedTools: ReadonlySet<string>;
}

export interface ToolCallResult<Output> {
  output: Output;
  captureId: string | null;
  cached: boolean;
}

export interface ToolGateway {
  call: <Input extends Record<string, unknown>, Output>(
    tool: ToolDefinition<Input, Output>,
    input: unknown,
    context: ToolCallContext,
  ) => Promise<ToolCallResult<Output>>;
}

interface ToolGatewayOptions {
  db: Kysely<Database>;
  redis: Redis;
  keyPrefix: string;
  creditGuard: CreditGuard;
  logger: Logger;
  retryDelayMs?: number;
}

function isProvider(source: ToolSource): source is Provider {
  return (providers as readonly string[]).includes(source);
}

function textContent(result: McpToolResult): string {
  if (!Array.isArray(result.content)) return "";
  return result.content
    .map((item: unknown) =>
      typeof item === "object" && item !== null && "text" in item && typeof item.text === "string"
        ? item.text
        : "",
    )
    .filter((text) => text !== "")
    .join("\n");
}

async function withTimeout<T>(work: Promise<T>, timeoutMs: number, toolName: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new ToolFailedError(`${toolName} did not answer within ${String(timeoutMs)} ms`));
    }, timeoutMs);
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export function createToolGateway({
  db,
  redis,
  keyPrefix,
  creditGuard,
  logger,
  retryDelayMs = DEFAULT_RETRY_DELAY_MS,
}: ToolGatewayOptions): ToolGateway {
  function cacheKey(toolName: string, input: unknown): string {
    const digest = createHash("sha256").update(JSON.stringify(input)).digest("hex");
    return `${keyPrefix}:cache:${toolName}:${digest}`;
  }

  async function readCache<Output>(key: string, schema: z.ZodType<Output>): Promise<Output | null> {
    const cached = await redis.get(key);
    if (cached === null) return null;
    const parsed = schema.safeParse(JSON.parse(cached));
    return parsed.success ? parsed.data : null;
  }

  async function invokeWithRetry<Input extends Record<string, unknown>, Output>(
    tool: ToolDefinition<Input, Output>,
    input: Input,
  ): Promise<McpToolResult> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= CALL_ATTEMPTS; attempt += 1) {
      try {
        return await withTimeout(
          tool.client.callTool(
            { name: tool.mcpToolName, arguments: input },
            { timeout: tool.timeoutMs },
          ),
          tool.timeoutMs,
          tool.name,
        );
      } catch (error) {
        lastError = error;
        logger.warn({ err: error, tool: tool.name, attempt }, "Tool call attempt failed");
        if (attempt < CALL_ATTEMPTS) await sleep(retryDelayMs);
      }
    }
    throw new ToolFailedError(`${tool.name} could not be reached`, { cause: lastError });
  }

  return {
    call: async (tool, input, context) => {
      const startedAt = performance.now();
      const record = (outcome: ToolOutcome, credits: number) =>
        recordToolCall(db, {
          source: tool.source,
          tool: tool.name,
          researchRunId: context.researchRunId,
          credits,
          outcome,
          durationMs: performance.now() - startedAt,
        });
      const capture = (output: Parameters<NonNullable<typeof tool.capture>>[0]) =>
        tool.capture ? savePageCapture(db, tool.capture(output)) : Promise.resolve(null);

      if (!context.allowedTools.has(tool.name)) {
        await record("blocked", 0);
        throw new ToolNotAllowedError(`The tool ${tool.name} is not available in this step`);
      }
      const parsedInput = tool.inputSchema.safeParse(input);
      if (!parsedInput.success) {
        await record("failure", 0);
        throw new ToolFailedError(`The input for ${tool.name} is not valid`);
      }

      const key = cacheKey(tool.name, parsedInput.data);
      if (tool.cacheTtlSeconds !== null) {
        const cached = await readCache(key, tool.outputSchema);
        if (cached !== null) {
          const captureId = await capture(cached);
          await record("cached", 0);
          return { output: cached, captureId, cached: true };
        }
      }

      const paidProvider = isProvider(tool.source) && tool.creditCost > 0 ? tool.source : null;
      if (paidProvider !== null && !(await creditGuard.reserve(paidProvider, tool.creditCost))) {
        await record("blocked", 0);
        throw new CreditLimitError(
          `The monthly ${providerLabels[paidProvider]} limit is reached, so ${tool.name} was not called`,
        );
      }
      const chargedCredits = paidProvider === null ? 0 : tool.creditCost;
      const refund = () =>
        paidProvider === null
          ? Promise.resolve()
          : creditGuard.refund(paidProvider, chargedCredits);

      let result: McpToolResult;
      try {
        result = await invokeWithRetry(tool, parsedInput.data);
      } catch (error) {
        await refund();
        await record("failure", 0);
        throw error;
      }
      if (result.isError === true) {
        await refund();
        await record("failure", 0);
        throw new ToolResultError(textContent(result) || `${tool.name} returned an error`);
      }
      const output = tool.outputSchema.safeParse(result.structuredContent);
      if (!output.success) {
        await record("failure", chargedCredits);
        throw new ToolFailedError(`${tool.name} returned an unexpected result`);
      }
      if (tool.cacheTtlSeconds !== null) {
        await redis.set(key, JSON.stringify(output.data), "EX", tool.cacheTtlSeconds);
      }
      const captureId = await capture(output.data);
      await record("success", chargedCredits);
      return { output: output.data, captureId, cached: false };
    },
  };
}
