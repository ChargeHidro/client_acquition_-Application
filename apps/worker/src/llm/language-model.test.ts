import { generateEncryptionKey, parseEncryptionKey, saveApiKey } from "@caa/secrets";
import type { Provider } from "@caa/shared";
import { generateText } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it } from "vitest";
import { ResearchError } from "../research/research-services.ts";
import { textReply } from "../test/mock-model.ts";
import { useTestInfrastructure } from "../test/infrastructure.ts";
import { createCreditGuard } from "../tools/credit-guard.ts";
import type { LlmProvider } from "./language-model.ts";
import { createLlmAccess } from "./language-model.ts";
import { LLM_GENERATE } from "./usage-middleware.ts";

const infrastructure = useTestInfrastructure("caa-test-llm");
const encryptionKey = parseEncryptionKey(generateEncryptionKey());
const RUN_ID = null;

function setup({ geminiLimit = 10, fails = false } = {}) {
  const { db, redis, keyPrefix } = infrastructure;
  const receivedKeys: string[] = [];
  const pacerTurns: number[] = [];
  const model = new MockLanguageModelV4({
    doGenerate: () =>
      fails ? Promise.reject(new Error("Gemini is down")) : Promise.resolve(textReply("Hello")),
  });
  const llm: LlmProvider = {
    provider: "gemini",
    createModel: (apiKey) => {
      receivedKeys.push(apiKey);
      return model;
    },
    userMessageFor: (error) =>
      error instanceof Error && error.message === "bad key" ? "Fix the key" : null,
  };
  const limits: Record<Provider, number> = {
    gemini: geminiLimit,
    "google-places": 0,
    tavily: 0,
    hunter: 0,
  };
  const access = createLlmAccess({
    db,
    encryptionKey,
    llm,
    creditGuard: createCreditGuard({ db, redis, keyPrefix, monthlyLimits: limits }),
    pacer: {
      waitForTurn: () => {
        pacerTurns.push(1);
        return Promise.resolve();
      },
    },
  });
  return { access, model, receivedKeys, pacerTurns };
}

function geminiCalls() {
  return infrastructure.db
    .selectFrom("toolCalls")
    .select(["provider", "tool", "outcome", "credits"])
    .orderBy("createdAt")
    .execute();
}

describe("LLM access", () => {
  it("asks for a key when none is saved", async () => {
    const { access } = setup();

    await expect(access.openModel(RUN_ID)).rejects.toThrow(
      new ResearchError("Add a Gemini API key in Settings to research companies."),
    );
  });

  it("uses the saved key, waits its turn and logs every request", async () => {
    await saveApiKey(infrastructure.db, encryptionKey, "gemini", "gemini-test-key-123");
    const { access, receivedKeys, pacerTurns } = setup();

    const model = await access.openModel(RUN_ID);
    const result = await generateText({ model, prompt: "Hi" });

    expect(result.text).toBe("Hello");
    expect(receivedKeys).toEqual(["gemini-test-key-123"]);
    expect(pacerTurns).toHaveLength(1);
    expect(await geminiCalls()).toEqual([
      { provider: "gemini", tool: LLM_GENERATE, outcome: "success", credits: 1 },
    ]);
  });

  it("refuses to call the model once the monthly budget is used", async () => {
    await saveApiKey(infrastructure.db, encryptionKey, "gemini", "gemini-test-key-123");
    const { access, model } = setup({ geminiLimit: 1 });
    const llm = await access.openModel(RUN_ID);
    await generateText({ model: llm, prompt: "First" });

    const error = await generateText({ model: llm, prompt: "Second", maxRetries: 0 }).catch(
      (thrown: unknown) => access.asResearchError(thrown),
    );

    expect(error).toEqual(
      new ResearchError(
        "This month's Gemini request budget is used up, so no more companies can be researched.",
      ),
    );
    expect(model.doGenerateCalls).toHaveLength(1);
    expect((await geminiCalls()).map((call) => call.outcome)).toEqual(["success", "blocked"]);
  });

  it("refunds and logs failed requests", async () => {
    await saveApiKey(infrastructure.db, encryptionKey, "gemini", "gemini-test-key-123");
    const { access } = setup({ geminiLimit: 1, fails: true });
    const llm = await access.openModel(RUN_ID);

    await expect(generateText({ model: llm, prompt: "Hi", maxRetries: 0 })).rejects.toThrow(
      "Gemini is down",
    );
    await expect(generateText({ model: llm, prompt: "Hi", maxRetries: 0 })).rejects.toThrow(
      "Gemini is down",
    );

    expect(await geminiCalls()).toEqual([
      { provider: "gemini", tool: LLM_GENERATE, outcome: "failure", credits: 0 },
      { provider: "gemini", tool: LLM_GENERATE, outcome: "failure", credits: 0 },
    ]);
  });

  it("turns provider errors it can explain into research errors", () => {
    const { access } = setup();

    expect(access.asResearchError(new Error("bad key"))).toEqual(new ResearchError("Fix the key"));
    const unknown = new Error("socket hang up");
    expect(access.asResearchError(unknown)).toBe(unknown);
  });
});
