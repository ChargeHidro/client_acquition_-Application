import { z } from "zod";
import { serviceTypeSchema } from "./services.ts";

export const MAX_COMPANIES_PER_RUN = 50;
export const MAX_PROJECT_VALUE_LAKH = 100;

export const researchTargetSchema = z.object({
  industry: z.string().trim().min(2, "Enter an industry").max(80),
  area: z.string().trim().min(2, "Enter an area").max(80),
  service: serviceTypeSchema,
  minimumProjectValueLakh: z
    .number("Enter a value in lakh")
    .int("Use a whole number")
    .min(1, "Minimum is ₹1 lakh")
    .max(MAX_PROJECT_VALUE_LAKH, `Maximum is ₹${String(MAX_PROJECT_VALUE_LAKH)} lakh`),
  companyCount: z
    .number("Enter how many companies to find")
    .int("Use a whole number")
    .min(1, "Find at least 1 company")
    .max(MAX_COMPANIES_PER_RUN, `At most ${String(MAX_COMPANIES_PER_RUN)} companies per run`),
});

export type ResearchTarget = z.infer<typeof researchTargetSchema>;

export const researchRunStatuses = ["queued", "running", "completed", "failed"] as const;

export const researchRunStatusSchema = z.enum(researchRunStatuses);

export type ResearchRunStatus = z.infer<typeof researchRunStatusSchema>;

export const researchRunSchema = z.object({
  id: z.string().min(1),
  target: researchTargetSchema,
  status: researchRunStatusSchema,
  companiesProcessed: z.number().int().min(0),
  createdAt: z.iso.datetime(),
  completedAt: z.iso.datetime().nullable(),
  error: z.string().nullable(),
});

export type ResearchRun = z.infer<typeof researchRunSchema>;

export function isRunActive(status: ResearchRunStatus): boolean {
  return status === "queued" || status === "running";
}
