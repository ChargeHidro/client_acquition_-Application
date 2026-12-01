import type { ReviewStatus } from "@caa/shared";

export const queryKeys = {
  dashboard: ["dashboard"] as const,
  researchRuns: ["research-runs"] as const,
  allCompanies: ["companies"] as const,
  companies: (reviewStatus: ReviewStatus) => ["companies", reviewStatus] as const,
  company: (id: string) => ["companies", "detail", id] as const,
  followUpsDue: ["companies", "follow-ups-due"] as const,
  outreach: (companyId: string) => ["outreach", companyId] as const,
  providerUsage: ["provider-usage"] as const,
  profile: ["profile"] as const,
  apiKeys: ["api-keys"] as const,
};
