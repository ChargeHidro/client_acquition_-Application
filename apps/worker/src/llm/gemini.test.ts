import { APICallError, RetryError } from "ai";
import { describe, expect, it } from "vitest";
import { DAILY_LIMIT_MESSAGE, REJECTED_KEY_MESSAGE, geminiProvider } from "./gemini.ts";

const gemini = geminiProvider("gemini-test");

function apiError(statusCode: number, responseBody: string): APICallError {
  return new APICallError({
    message: "Request failed",
    url: "https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent",
    requestBodyValues: {},
    statusCode,
    responseBody,
  });
}

describe("Gemini provider", () => {
  it.each([
    [apiError(400, '{"error":{"details":[{"reason":"API_KEY_INVALID"}]}}'), REJECTED_KEY_MESSAGE],
    [apiError(403, '{"error":{"status":"PERMISSION_DENIED"}}'), REJECTED_KEY_MESSAGE],
    [
      apiError(429, '{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"}'),
      DAILY_LIMIT_MESSAGE,
    ],
    [apiError(429, '{"quotaId":"GenerateRequestsPerMinutePerProjectPerModel-FreeTier"}'), null],
    [apiError(500, "Internal error"), null],
    [new Error("socket hang up"), null],
  ])("explains %s to the user as %s", (error, message) => {
    expect(gemini.userMessageFor(error)).toBe(message);
  });

  it("looks inside retry errors", () => {
    const error = new RetryError({
      message: "Failed after 2 attempts",
      reason: "maxRetriesExceeded",
      errors: [apiError(429, "GenerateRequestsPerDayPerProjectPerModel")],
    });

    expect(gemini.userMessageFor(error)).toBe(DAILY_LIMIT_MESSAGE);
  });
});
