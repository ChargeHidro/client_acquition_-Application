import { createGoogle } from "@ai-sdk/google";
import { APICallError, RetryError } from "ai";
import type { LlmProvider } from "./language-model.ts";

const TOO_MANY_REQUESTS = 429;
const AUTH_FAILURE_STATUSES = new Set([401, 403]);
const INVALID_KEY_MARKER = "API_KEY_INVALID";
const DAILY_QUOTA_MARKER = "PerDay";

export const REJECTED_KEY_MESSAGE = "Google rejected the Gemini API key. Check it in Settings.";
export const DAILY_LIMIT_MESSAGE =
  "Gemini's free daily request limit is used up. Try again tomorrow.";

function apiCallErrorOf(error: unknown): APICallError | null {
  if (APICallError.isInstance(error)) return error;
  if (RetryError.isInstance(error)) return apiCallErrorOf(error.lastError);
  return null;
}

function geminiErrorMessage(error: unknown): string | null {
  const apiError = apiCallErrorOf(error);
  if (apiError === null) return null;
  const body = apiError.responseBody ?? "";
  const status = apiError.statusCode;
  if (body.includes(INVALID_KEY_MARKER)) return REJECTED_KEY_MESSAGE;
  if (status !== undefined && AUTH_FAILURE_STATUSES.has(status)) return REJECTED_KEY_MESSAGE;
  if (status === TOO_MANY_REQUESTS && body.includes(DAILY_QUOTA_MARKER)) {
    return DAILY_LIMIT_MESSAGE;
  }
  return null;
}

export function geminiProvider(modelId: string): LlmProvider {
  return {
    provider: "gemini",
    createModel: (apiKey) => createGoogle({ apiKey })(modelId),
    userMessageFor: geminiErrorMessage,
  };
}
