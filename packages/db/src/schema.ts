import type { ColumnType, Generated, Insertable, Selectable } from "kysely";

type DefaultedTimestamp = ColumnType<Date, Date | string | undefined, Date | string>;
type NullableTimestamp = ColumnType<
  Date | null,
  Date | string | null | undefined,
  Date | string | null
>;

export interface ProfileTable {
  id: Generated<number>;
  fullName: string;
  businessName: Generated<string>;
  positioning: Generated<string>;
  offer: Generated<string>;
  services: string[];
  portfolioLinks: Generated<string[]>;
  hunterMinimumScore: number;
  defaultCompanyCount: number;
  updatedAt: DefaultedTimestamp;
}

export interface ApiKeyTable {
  provider: string;
  ciphertext: Buffer;
  iv: Buffer;
  authTag: Buffer;
  updatedAt: DefaultedTimestamp;
}

export interface ResearchRunTable {
  id: Generated<string>;
  industry: string;
  area: string;
  service: string;
  minimumProjectValueLakh: number;
  companyCount: number;
  status: Generated<string>;
  companiesProcessed: Generated<number>;
  error: string | null;
  createdAt: DefaultedTimestamp;
  startedAt: NullableTimestamp;
  completedAt: NullableTimestamp;
}

export interface CompanyTable {
  id: Generated<string>;
  researchRunId: string;
  name: string;
  website: string;
  domain: string;
  industry: string;
  location: string;
  sizeLabel: string | null;
  summary: string;
  likelyNeed: string;
  reviewStatus: Generated<string>;
  totalScore: number;
  researchedAt: DefaultedTimestamp;
  pipelineStage: Generated<string>;
  nextFollowUpAt: NullableTimestamp;
  draftStatus: Generated<string>;
  draftError: string | null;
}

export interface CompanyChannelTable {
  id: Generated<string>;
  companyId: string;
  kind: string;
  value: string;
  sourceUrl: string;
  createdAt: DefaultedTimestamp;
}

export interface LeadActivityTable {
  id: Generated<string>;
  companyId: string;
  kind: string;
  body: string;
  createdAt: DefaultedTimestamp;
}

export interface OutreachDraftTable {
  id: Generated<string>;
  companyId: string;
  step: number;
  channel: string;
  subject: string | null;
  body: string;
  status: Generated<string>;
  sentAt: NullableTimestamp;
  createdAt: DefaultedTimestamp;
  updatedAt: DefaultedTimestamp;
}

export interface ScoreItemTable {
  companyId: string;
  category: string;
  points: number;
  reason: string;
}

export interface PageCaptureTable {
  id: Generated<string>;
  url: string;
  contentHash: string;
  content: string | null;
  fetchedAt: DefaultedTimestamp;
}

export interface EvidenceTable {
  id: Generated<string>;
  companyId: string;
  kind: string;
  statement: string;
  sourceUrl: string | null;
  quote: string | null;
  verified: Generated<boolean>;
  pageCaptureId: string | null;
  createdAt: DefaultedTimestamp;
}

export interface ContactTable {
  id: Generated<string>;
  companyId: string;
  name: string;
  title: string;
  email: string | null;
  emailSource: string | null;
  linkedinUrl: string | null;
  sourceUrl: string | null;
  createdAt: DefaultedTimestamp;
}

export interface ToolCallTable {
  id: Generated<string>;
  provider: string;
  tool: string;
  researchRunId: string | null;
  companyId: string | null;
  credits: Generated<number>;
  outcome: string;
  durationMs: number;
  createdAt: DefaultedTimestamp;
}

export interface Database {
  profile: ProfileTable;
  apiKeys: ApiKeyTable;
  researchRuns: ResearchRunTable;
  companies: CompanyTable;
  scoreItems: ScoreItemTable;
  pageCaptures: PageCaptureTable;
  evidence: EvidenceTable;
  contacts: ContactTable;
  toolCalls: ToolCallTable;
  companyChannels: CompanyChannelTable;
  leadActivities: LeadActivityTable;
  outreachDrafts: OutreachDraftTable;
}

export type ResearchRunRow = Selectable<ResearchRunTable>;
export type CompanyRow = Selectable<CompanyTable>;
export type ScoreItemRow = Selectable<ScoreItemTable>;
export type EvidenceRow = Selectable<EvidenceTable>;
export type ContactRow = Selectable<ContactTable>;
export type ProfileRow = Selectable<ProfileTable>;
export type CompanyChannelRow = Selectable<CompanyChannelTable>;
export type LeadActivityRow = Selectable<LeadActivityTable>;
export type OutreachDraftRow = Selectable<OutreachDraftTable>;

export type NewCompany = Insertable<CompanyTable>;
export type NewScoreItem = Insertable<ScoreItemTable>;
export type NewEvidence = Insertable<EvidenceTable>;
export type NewContact = Insertable<ContactTable>;
export type NewToolCall = Insertable<ToolCallTable>;
