import type { Database } from "@caa/db";
import type { Kysely } from "kysely";
import type {
  CompanyInvestigator,
  FoundEvidence,
  InvestigatedCompany,
  InvestigationRequest,
} from "../research-services.ts";
import type { CompanyAgent } from "./company-agent.ts";
import type { CompanyFindings } from "./company-findings.ts";
import type { CheckedFact } from "./fact-verification.ts";
import { channelsFrom } from "./contact-channels.ts";
import { checkFindings, loadPageTexts } from "./fact-verification.ts";
import { scoreLead } from "./lead-scoring.ts";

interface AgentInvestigatorOptions {
  db: Kysely<Database>;
  agent: CompanyAgent;
}

function filledText(value: string | null): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

function evidenceFrom(findings: CompanyFindings, facts: CheckedFact[]): FoundEvidence[] {
  return [
    ...facts.map((fact) => ({
      kind: "fact" as const,
      statement: fact.statement,
      sourceUrl: fact.sourceUrl,
      quote: fact.quote,
      verified: fact.verified,
      pageCaptureId: fact.pageCaptureId,
    })),
    ...findings.estimates.map((estimate) => ({
      kind: "estimate" as const,
      statement: `${estimate.statement} (Based on: ${estimate.basis})`,
      sourceUrl: null,
      quote: null,
      verified: false,
      pageCaptureId: null,
    })),
    ...findings.unknowns.map((unknown) => ({
      kind: "unknown" as const,
      statement: unknown,
      sourceUrl: null,
      quote: null,
      verified: false,
      pageCaptureId: null,
    })),
  ];
}

export function createAgentInvestigator({
  db,
  agent,
}: AgentInvestigatorOptions): CompanyInvestigator {
  return {
    investigate: async (request: InvestigationRequest): Promise<InvestigatedCompany> => {
      const { candidate, target } = request;
      const { findings, pagesRead } = await agent.investigate(request);
      const pages = await loadPageTexts(db, pagesRead);
      const { facts, contacts } = checkFindings(findings, pages);
      const channels = channelsFrom(pagesRead);
      return {
        name: filledText(findings.companyName) ?? candidate.name,
        website: pagesRead[0]?.url ?? candidate.website,
        industry: target.industry,
        location: filledText(findings.location) ?? candidate.location,
        sizeLabel: filledText(findings.sizeLabel),
        summary: findings.summary,
        likelyNeed: findings.likelyNeed,
        score: scoreLead({ findings, facts, contacts, channels, target }),
        evidence: evidenceFrom(findings, facts),
        contacts,
        channels,
      };
    },
  };
}
