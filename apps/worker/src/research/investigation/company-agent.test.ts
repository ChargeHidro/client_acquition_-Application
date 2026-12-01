import { createLogger } from "@caa/logger";
import type { ResearchTarget } from "@caa/shared";
import type { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it } from "vitest";
import type { LlmAccess } from "../../llm/language-model.ts";
import { candidate } from "../../test/fake-services.ts";
import { fakePageGateway, page } from "../../test/fake-pages.ts";
import { sampleFindings } from "../../test/findings.ts";
import { scriptedModel, textReply, toolCallReply } from "../../test/mock-model.ts";
import { readPageTool } from "../../tools/web-reader.ts";
import { ResearchError } from "../research-services.ts";
import type { AgentLimits } from "./company-agent.ts";
import { DEFAULT_AGENT_LIMITS, createCompanyAgent } from "./company-agent.ts";
import { READ_PAGE_AGENT_TOOL } from "./site-reader.ts";

const company = candidate("Northwind");
const HOME = "https://northwind.example/";
const ABOUT = "https://northwind.example/about";
const GALLERY = "https://northwind.example/gallery";
const target: ResearchTarget = {
  industry: "Auto components",
  area: "Gurugram",
  service: "erp-crm",
  minimumProjectValueLakh: 3,
  companyCount: 5,
};
const logger = createLogger("company-agent-test", "silent");
const unusedClient = { callTool: () => Promise.reject(new Error("not used")) };

function llmWith(model: MockLanguageModelV4, asResearchError = (error: unknown) => error) {
  const access: LlmAccess = { openModel: () => Promise.resolve(model), asResearchError };
  return access;
}

function agentWith(model: MockLanguageModelV4, limits: AgentLimits = DEFAULT_AGENT_LIMITS) {
  const gateway = fakePageGateway([
    page(HOME, "Northwind makes castings.", [ABOUT, GALLERY]),
    page(ABOUT, "We run our two plants in Manesar."),
    page(GALLERY, "Photos of our new paint shop."),
  ]);
  const agent = createCompanyAgent({
    gateway,
    readPage: readPageTool(unusedClient),
    llm: llmWith(model),
    logger,
    limits,
  });
  return { agent, gateway };
}

const request = { candidate: company, target, researchRunId: null };

describe("company agent", () => {
  it("reads the likely pages up front so one model request is enough", async () => {
    const model = scriptedModel([textReply(JSON.stringify(sampleFindings()))]);
    const { agent, gateway } = agentWith(model);

    const report = await agent.investigate(request);

    expect(report.findings).toEqual(sampleFindings());
    expect(report.modelSteps).toBe(1);
    expect(gateway.requestedUrls).toEqual([HOME, ABOUT]);
    expect(report.pagesRead.map((read) => read.url)).toEqual([HOME, ABOUT]);
    const prompt = JSON.stringify(model.doGenerateCalls[0]?.prompt);
    expect(prompt).toContain("Northwind makes castings.");
    expect(prompt).toContain("We run our two plants in Manesar.");
    expect(prompt).toContain("Auto components in Gurugram");
  });

  it("reads more pages when the model asks, then returns its report", async () => {
    const model = scriptedModel([
      toolCallReply([
        { toolName: READ_PAGE_AGENT_TOOL, input: { url: GALLERY } },
        { toolName: READ_PAGE_AGENT_TOOL, input: { url: "https://other.example/" } },
      ]),
      textReply(JSON.stringify(sampleFindings())),
    ]);
    const { agent, gateway } = agentWith(model);

    const report = await agent.investigate(request);

    expect(report.modelSteps).toBe(2);
    expect(gateway.requestedUrls).toEqual([HOME, ABOUT, GALLERY]);
    const secondPrompt = JSON.stringify(model.doGenerateCalls[1]?.prompt);
    expect(secondPrompt).toContain("Photos of our new paint shop.");
    expect(secondPrompt).toContain("Only pages on northwind.example can be read.");
  });

  it("takes the tools away on the last step so the model must report", async () => {
    const model = scriptedModel([
      toolCallReply([{ toolName: READ_PAGE_AGENT_TOOL, input: { url: GALLERY } }]),
      textReply(JSON.stringify(sampleFindings())),
    ]);
    const { agent } = agentWith(model, { ...DEFAULT_AGENT_LIMITS, maxSteps: 2 });

    await agent.investigate(request);

    expect(model.doGenerateCalls[0]?.tools?.map((tool) => tool.name)).toEqual([
      READ_PAGE_AGENT_TOOL,
    ]);
    expect(model.doGenerateCalls[1]?.tools ?? []).toEqual([]);
  });

  it("fails the company with a clear message when the report is not valid", async () => {
    const model = scriptedModel([textReply('{"companyName": "Northwind"}')]);
    const { agent } = agentWith(model);

    await expect(agent.investigate(request)).rejects.toThrow(
      new ResearchError("The research agent did not return a usable report for this company."),
    );
  });

  it("explains model errors through the provider", async () => {
    const model = scriptedModel([]);
    model.doGenerate = () => Promise.reject(new Error("quota"));
    const explained = new ResearchError("Limit reached");
    const agent = createCompanyAgent({
      gateway: fakePageGateway([page(HOME, "Home")]),
      readPage: readPageTool(unusedClient),
      llm: llmWith(model, () => explained),
      logger,
    });

    await expect(agent.investigate(request)).rejects.toBe(explained);
  });

  it("refuses a candidate without a usable website", async () => {
    const { agent } = agentWith(scriptedModel([]));

    await expect(
      agent.investigate({ ...request, candidate: { ...company, website: "ftp://northwind" } }),
    ).rejects.toBeInstanceOf(ResearchError);
  });
});
