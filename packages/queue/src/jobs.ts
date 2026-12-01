import { z } from "zod";

export const RESEARCH_QUEUE_NAME = "research";
export const COMPANY_QUEUE_NAME = "company-research";
export const OUTREACH_QUEUE_NAME = "outreach";

export const DISCOVER_COMPANIES_JOB = "discover-companies";
export const FINALIZE_RUN_JOB = "finalize-run";
export const INVESTIGATE_COMPANY_JOB = "investigate-company";
export const DRAFT_OUTREACH_JOB = "draft-outreach";

export const runJobDataSchema = z.object({ researchRunId: z.uuid() });

export type RunJobData = z.infer<typeof runJobDataSchema>;

export const companyCandidateSchema = z.object({
  name: z.string().min(1),
  website: z.url(),
  domain: z.string().min(1),
  location: z.string().min(1),
});

export type CompanyCandidate = z.infer<typeof companyCandidateSchema>;

export const companyJobDataSchema = z.object({
  researchRunId: z.uuid(),
  candidate: companyCandidateSchema,
});

export type CompanyJobData = z.infer<typeof companyJobDataSchema>;

export function finalizeJobId(researchRunId: string): string {
  return `${researchRunId}-finalize`;
}

export function companyJobId(researchRunId: string, domain: string): string {
  return `${researchRunId}-${domain.replaceAll(":", "-")}`;
}

export const outreachJobDataSchema = z.object({
  companyId: z.uuid(),
  step: z.number().int().min(0),
});

export type OutreachJobData = z.infer<typeof outreachJobDataSchema>;
