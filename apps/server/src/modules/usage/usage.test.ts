import { providerUsageSchema, providers } from "@caa/shared";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { insertToolCall } from "../../test/seed.ts";
import { bodyOf } from "../../test/response-body.ts";
import { useTestContext } from "../../test/test-context.ts";

const usageListSchema = z.array(providerUsageSchema);

const context = useTestContext();

function lastMonth(): Date {
  const date = new Date();
  date.setUTCMonth(date.getUTCMonth() - 1, 1);
  return date;
}

describe("/api/provider-usage", () => {
  it("lists every provider with its limit, even before any calls", async () => {
    const response = await context.api().get("/api/provider-usage");

    const usage = bodyOf(usageListSchema, response);

    expect(usage.map((item) => item.provider)).toEqual([...providers]);
    expect(usage[3]).toEqual({
      provider: "hunter",
      used: 0,
      monthlyLimit: 50,
      unit: "credits",
    });
  });

  it("sums only this month's credits", async () => {
    await insertToolCall(context.db, "tavily", 2);
    await insertToolCall(context.db, "tavily", 3);
    await insertToolCall(context.db, "tavily", 40, lastMonth());

    const response = await context.api().get("/api/provider-usage");
    const tavily = bodyOf(usageListSchema, response).find((usage) => usage.provider === "tavily");

    expect(tavily?.used).toBe(5);
  });
});
