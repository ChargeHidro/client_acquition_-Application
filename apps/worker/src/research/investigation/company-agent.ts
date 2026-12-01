import type { Logger } from "@caa/logger";
import type { ReadPageResult } from "@caa/mcp-web-reader";
import {
  NoObjectGeneratedError,
  NoOutputGeneratedError,
  Output,
  generateText,
  isStepCount,
} from "ai";
import { siteAddressOf } from "../../lib/domain.ts";
import type { LlmAccess } from "../../llm/language-model.ts";
import type { ReadPageInput } from "../../tools/web-reader.ts";
import type { ToolDefinition, ToolGateway } from "../../tools/tool-gateway.ts";
import type { InvestigationRequest } from "../research-services.ts";
import { ResearchError } from "../research-services.ts";
import { agentInstructions, agentPrompt } from "./agent-prompt.ts";
import type { CompanyFindings } from "./company-findings.ts";
import { companyFindingsSchema, trimFindings } from "./company-findings.ts";
import { pickPages } from "./page-picker.ts";
import type { PageRecord } from "./site-reader.ts";
import { READ_PAGE_AGENT_TOOL, createSiteReader } from "./site-reader.ts";

export const DEFAULT_AGENT_LIMITS: AgentLimits = {
  maxSteps: 4,
  maxPages: 8,
  pagesPickedUpFront: 5,
  maxOutputTokens: 8_192,
  totalTimeoutMs: 300_000,
};

const MODEL_RETRIES = 1;
const NO_REPORT_MESSAGE = "The research agent did not return a usable report for this company.";

export interface AgentLimits {
  maxSteps: number;
  maxPages: number;
  pagesPickedUpFront: number;
  maxOutputTokens: number;
  totalTimeoutMs: number;
}

export interface AgentReport {
  findings: CompanyFindings;
  pagesRead: PageRecord[];
  modelSteps: number;
}

export interface CompanyAgent {
  investigate: (request: InvestigationRequest) => Promise<AgentReport>;
}

interface CompanyAgentOptions {
  gateway: ToolGateway;
  readPage: ToolDefinition<ReadPageInput, ReadPageResult>;
  llm: LlmAccess;
  logger: Logger;
  limits?: AgentLimits;
}

function isMissingReport(error: unknown): boolean {
  return NoObjectGeneratedError.isInstance(error) || NoOutputGeneratedError.isInstance(error);
}

export function createCompanyAgent({
  gateway,
  readPage,
  llm,
  logger,
  limits = DEFAULT_AGENT_LIMITS,
}: CompanyAgentOptions): CompanyAgent {
  const lastStep = limits.maxSteps - 1;

  return {
    investigate: async ({ candidate, target, researchRunId }) => {
      const site = siteAddressOf(candidate.website);
      if (site === null) throw new ResearchError(`${candidate.website} is not a usable website`);
      const reader = createSiteReader({
        gateway,
        readPage,
        domain: site.domain,
        researchRunId,
        maxPages: limits.maxPages,
      });
      const homepage = await reader.readHomepage(site.homepage);
      const otherPages = await reader.readPages(
        pickPages(homepage.links, site.homepage, site.domain, limits.pagesPickedUpFront),
      );
      const model = await llm.openModel(researchRunId);

      try {
        const result = await generateText({
          model,
          instructions: agentInstructions(limits.maxPages),
          prompt: agentPrompt({ candidate, target, homepage: homepage.page, otherPages }),
          tools: { [READ_PAGE_AGENT_TOOL]: reader.readPageTool },
          output: Output.object({ schema: companyFindingsSchema }),
          stopWhen: isStepCount(limits.maxSteps),
          prepareStep: ({ stepNumber }) =>
            stepNumber >= lastStep ? { activeTools: [], toolChoice: "none" } : {},
          maxRetries: MODEL_RETRIES,
          maxOutputTokens: limits.maxOutputTokens,
          timeout: { totalMs: limits.totalTimeoutMs },
        });
        const report = {
          findings: trimFindings(result.output),
          pagesRead: reader.pagesRead(),
          modelSteps: result.steps.length,
        };
        logger.info(
          {
            domain: site.domain,
            modelSteps: report.modelSteps,
            pagesRead: report.pagesRead.length,
            facts: report.findings.facts.length,
          },
          "Company investigated",
        );
        return report;
      } catch (error) {
        if (isMissingReport(error)) throw new ResearchError(NO_REPORT_MESSAGE, { cause: error });
        throw llm.asResearchError(error);
      }
    },
  };
}
