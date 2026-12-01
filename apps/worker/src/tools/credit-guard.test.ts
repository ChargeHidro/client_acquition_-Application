import type { Provider } from "@caa/shared";
import { describe, expect, it } from "vitest";
import { useTestInfrastructure } from "../test/infrastructure.ts";
import { createCreditGuard } from "./credit-guard.ts";
import { recordToolCall } from "./tool-records.ts";

const infrastructure = useTestInfrastructure("caa-test-credits");

const limits: Record<Provider, number> = {
  gemini: 100,
  "google-places": 100,
  tavily: 5,
  hunter: 2,
};

function guard(now = () => new Date("2026-12-15T10:00:00Z")) {
  return createCreditGuard({
    db: infrastructure.db,
    redis: infrastructure.redis,
    keyPrefix: infrastructure.keyPrefix,
    monthlyLimits: limits,
    now,
  });
}

describe("credit guard", () => {
  it("allows calls until the monthly limit and refuses the next one", async () => {
    const credits = guard();

    expect(await credits.reserve("hunter", 1)).toBe(true);
    expect(await credits.reserve("hunter", 1)).toBe(true);
    expect(await credits.reserve("hunter", 1)).toBe(false);
  });

  it("starts from the credits already logged this month", async () => {
    await recordToolCall(infrastructure.db, {
      source: "tavily",
      tool: "search",
      researchRunId: null,
      credits: 4,
      outcome: "success",
      durationMs: 10,
    });
    const credits = guard(() => new Date());

    expect(await credits.reserve("tavily", 1)).toBe(true);
    expect(await credits.reserve("tavily", 1)).toBe(false);
  });

  it("never lets parallel calls go over the limit", async () => {
    const credits = guard();

    const results = await Promise.all(
      Array.from({ length: 20 }, () => credits.reserve("tavily", 1)),
    );

    expect(results.filter(Boolean)).toHaveLength(5);
  });

  it("gives back refunded credits", async () => {
    const credits = guard();
    await credits.reserve("hunter", 2);

    await credits.refund("hunter", 1);

    expect(await credits.reserve("hunter", 1)).toBe(true);
    expect(await credits.reserve("hunter", 1)).toBe(false);
  });

  it("starts a new count in a new month", async () => {
    let today = new Date("2026-12-31T23:00:00Z");
    const credits = guard(() => today);
    await credits.reserve("hunter", 2);

    today = new Date("2027-01-01T01:00:00Z");

    expect(await credits.reserve("hunter", 2)).toBe(true);
  });
});
