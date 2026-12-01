import type {
  ApiKeyStatus,
  Company,
  DashboardSummary,
  DraftUpdate,
  OutreachState,
  PipelineStage,
  Profile,
  Provider,
  ProviderUsage,
  ResearchRun,
  ResearchTarget,
  ReviewStatus,
} from "@caa/shared";

export interface CompanyFilter {
  reviewStatus: ReviewStatus;
}

export interface ApiClient {
  isDemo: boolean;
  getDashboardSummary: () => Promise<DashboardSummary>;
  listResearchRuns: () => Promise<ResearchRun[]>;
  startResearchRun: (target: ResearchTarget) => Promise<ResearchRun>;
  listCompanies: (filter: CompanyFilter) => Promise<Company[]>;
  getCompany: (id: string) => Promise<Company>;
  setReviewStatus: (id: string, status: ReviewStatus) => Promise<Company>;
  setPipelineStage: (id: string, stage: PipelineStage) => Promise<Company>;
  listFollowUpsDue: () => Promise<Company[]>;
  getOutreach: (companyId: string) => Promise<OutreachState>;
  requestDrafts: (companyId: string, step: number) => Promise<OutreachState>;
  updateDraft: (companyId: string, draftId: string, update: DraftUpdate) => Promise<OutreachState>;
  markDraftSent: (companyId: string, draftId: string) => Promise<OutreachState>;
  addNote: (companyId: string, body: string) => Promise<OutreachState>;
  listProviderUsage: () => Promise<ProviderUsage[]>;
  getProfile: () => Promise<Profile | null>;
  updateProfile: (profile: Profile) => Promise<Profile>;
  listApiKeys: () => Promise<ApiKeyStatus[]>;
  saveApiKey: (provider: Provider, key: string) => Promise<ApiKeyStatus>;
  deleteApiKey: (provider: Provider) => Promise<ApiKeyStatus>;
}

export class NotFoundError extends Error {
  override name = "NotFoundError";
}
