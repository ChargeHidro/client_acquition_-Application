import { apiKeyStatusSchema } from "@caa/shared";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { bodyOf, errorOf } from "../../test/response-body.ts";
import { useTestContext } from "../../test/test-context.ts";

const context = useTestContext();

const SAMPLE_KEY = "tvly-sample-key-123456";

describe("/api/api-keys", () => {
  it("lists every provider without any key material", async () => {
    await context.api().put("/api/api-keys/tavily").send({ key: SAMPLE_KEY });

    const response = await context.api().get("/api/api-keys");
    const statuses = bodyOf(z.array(apiKeyStatusSchema), response);

    expect(statuses.map((status) => [status.provider, status.connected])).toEqual([
      ["gemini", false],
      ["google-places", false],
      ["tavily", true],
      ["hunter", false],
    ]);
    expect(response.text).not.toContain(SAMPLE_KEY);
  });

  it("saves a key encrypted and never returns it", async () => {
    const response = await context.api().put("/api/api-keys/tavily").send({ key: SAMPLE_KEY });
    const stored = await context.db
      .selectFrom("apiKeys")
      .select("ciphertext")
      .executeTakeFirstOrThrow();

    expect(response.status).toBe(200);
    expect(bodyOf(apiKeyStatusSchema, response)).toMatchObject({
      provider: "tavily",
      connected: true,
    });
    expect(response.text).not.toContain(SAMPLE_KEY);
    expect(stored.ciphertext.toString("utf8")).not.toContain(SAMPLE_KEY);
  });

  it("removes a key", async () => {
    await context.api().put("/api/api-keys/hunter").send({ key: SAMPLE_KEY });

    const response = await context.api().delete("/api/api-keys/hunter");

    expect(bodyOf(apiKeyStatusSchema, response)).toEqual({
      provider: "hunter",
      connected: false,
      updatedAt: null,
    });
  });

  it("rejects an invalid key without echoing it", async () => {
    const response = await context
      .api()
      .put("/api/api-keys/gemini")
      .send({ key: "has a space-in-it" });

    expect(response.status).toBe(400);
    expect(errorOf(response).fieldErrors).toEqual({ key: "Remove the spaces from the key" });
    expect(response.text).not.toContain("space-in-it");
  });

  it("answers 404 for an unknown provider", async () => {
    const response = await context.api().put("/api/api-keys/openai").send({ key: SAMPLE_KEY });

    expect(response.status).toBe(404);
  });
});
