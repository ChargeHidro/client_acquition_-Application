import type { Database } from "@caa/db";
import { readApiKey } from "@caa/secrets";
import type { Provider } from "@caa/shared";
import { providerLabels } from "@caa/shared";
import type { LanguageModel } from "ai";
import { wrapLanguageModel } from "ai";
import type { Kysely } from "kysely";
import { ResearchError } from "../research/research-services.ts";
import type { CreditGuard } from "../tools/credit-guard.ts";
import { CreditLimitError } from "../tools/tool-errors.ts";
import type { RequestPacer } from "./request-pacer.ts";
import { usageMiddleware } from "./usage-middleware.ts";

export type ProviderModel = Parameters<typeof wrapLanguageModel>[0]["model"];

export interface LlmProvider {
  provider: Provider;
  createModel: (apiKey: string) => ProviderModel;
  userMessageFor: (error: unknown) => string | null;
}

export interface LlmAccess {
  openModel: (researchRunId: string | null) => Promise<LanguageModel>;
  asResearchError: (error: unknown) => unknown;
}

interface LlmAccessOptions {
  db: Kysely<Database>;
  encryptionKey: Buffer;
  llm: LlmProvider;
  creditGuard: CreditGuard;
  pacer: RequestPacer;
}

export function createLlmAccess({
  db,
  encryptionKey,
  llm,
  creditGuard,
  pacer,
}: LlmAccessOptions): LlmAccess {
  const label = providerLabels[llm.provider];

  function userMessageFor(error: unknown): string | null {
    if (error instanceof CreditLimitError) {
      return `This month's ${label} request budget is used up, so no more companies can be researched.`;
    }
    return llm.userMessageFor(error);
  }

  return {
    openModel: async (researchRunId) => {
      const apiKey = await readApiKey(db, encryptionKey, llm.provider);
      if (apiKey === null) {
        throw new ResearchError(`Add a ${label} API key in Settings to research companies.`);
      }
      return wrapLanguageModel({
        model: llm.createModel(apiKey),
        middleware: usageMiddleware({
          db,
          provider: llm.provider,
          creditGuard,
          pacer,
          researchRunId,
        }),
      });
    },
    asResearchError: (error) => {
      if (error instanceof ResearchError) return error;
      const message = userMessageFor(error);
      return message === null ? error : new ResearchError(message, { cause: error });
    },
  };
}
