import type { Database } from "@caa/db";
import type { Provider } from "@caa/shared";
import { providerLabels } from "@caa/shared";
import type { LanguageModelMiddleware } from "ai";
import type { Kysely } from "kysely";
import type { CreditGuard } from "../tools/credit-guard.ts";
import { CreditLimitError } from "../tools/tool-errors.ts";
import { recordToolCall } from "../tools/tool-records.ts";
import type { RequestPacer } from "./request-pacer.ts";

export const LLM_GENERATE = "llm.generate";

const CREDITS_PER_REQUEST = 1;

interface UsageMiddlewareOptions {
  db: Kysely<Database>;
  provider: Provider;
  creditGuard: CreditGuard;
  pacer: RequestPacer;
  researchRunId: string | null;
}

export function usageMiddleware({
  db,
  provider,
  creditGuard,
  pacer,
  researchRunId,
}: UsageMiddlewareOptions): LanguageModelMiddleware {
  async function record(outcome: "success" | "failure" | "blocked", startedAt: number) {
    await recordToolCall(db, {
      source: provider,
      tool: LLM_GENERATE,
      researchRunId,
      credits: outcome === "success" ? CREDITS_PER_REQUEST : 0,
      outcome,
      durationMs: performance.now() - startedAt,
    });
  }

  return {
    wrapGenerate: async ({ doGenerate }) => {
      const startedAt = performance.now();
      if (!(await creditGuard.reserve(provider, CREDITS_PER_REQUEST))) {
        await record("blocked", startedAt);
        throw new CreditLimitError(`The monthly ${providerLabels[provider]} limit is reached`);
      }
      await pacer.waitForTurn();
      try {
        const result = await doGenerate();
        await record("success", startedAt);
        return result;
      } catch (error) {
        await creditGuard.refund(provider, CREDITS_PER_REQUEST);
        await record("failure", startedAt);
        throw error;
      }
    },
    wrapStream: () => Promise.reject(new Error("Streaming is not used by the research agent")),
  };
}
