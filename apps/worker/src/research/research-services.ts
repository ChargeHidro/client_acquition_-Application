import type { CompanyCandidate } from "@caa/queue";
import type { ChannelKind, Contact, Evidence, LeadScore, ResearchTarget } from "@caa/shared";

export interface DiscoveryRequest {
  researchRunId: string | null;
  target: ResearchTarget;
  limit: number;
  knownDomains: ReadonlySet<string>;
}

export interface CompanyDiscovery {
  discover: (request: DiscoveryRequest) => Promise<CompanyCandidate[]>;
}

export type FoundEvidence = Omit<Evidence, "id"> & { pageCaptureId: string | null };

export type FoundContact = Omit<Contact, "id">;

export interface FoundChannel {
  kind: ChannelKind;
  value: string;
  sourceUrl: string;
}

export interface InvestigatedCompany {
  name: string;
  website: string;
  industry: string;
  location: string;
  sizeLabel: string | null;
  summary: string;
  likelyNeed: string;
  score: LeadScore;
  evidence: FoundEvidence[];
  contacts: FoundContact[];
  channels: FoundChannel[];
}

export interface InvestigationRequest {
  candidate: CompanyCandidate;
  target: ResearchTarget;
  researchRunId: string | null;
}

export interface CompanyInvestigator {
  investigate: (request: InvestigationRequest) => Promise<InvestigatedCompany>;
}

export interface ResearchServices {
  discovery: CompanyDiscovery;
  investigator: CompanyInvestigator;
}

export class ResearchError extends Error {
  override name = "ResearchError";
}
