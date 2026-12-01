import { describe, expect, it } from "vitest";
import type { ProviderUsage } from "./usage.ts";
import { isNearLimit, usageRatio } from "./usage.ts";

function usage(used: number, monthlyLimit: number): ProviderUsage {
  return { provider: "hunter", used, monthlyLimit, unit: "searches" };
}

describe("provider usage", () => {
  it("computes the used share of the monthly limit", () => {
    expect(usageRatio(usage(5, 25))).toBe(0.2);
  });

  it("never reports more than the full limit", () => {
    expect(usageRatio(usage(30, 25))).toBe(1);
  });

  it("warns from 80% of the limit", () => {
    expect(isNearLimit(usage(19, 25))).toBe(false);
    expect(isNearLimit(usage(20, 25))).toBe(true);
  });
});
