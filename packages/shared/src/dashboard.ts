import { z } from "zod";

export const dashboardSummarySchema = z.object({
  companiesResearched: z.number().int().min(0),
  awaitingReview: z.number().int().min(0),
  highPriorityLeads: z.number().int().min(0),
  keptLeads: z.number().int().min(0),
  decisionMakersFound: z.number().int().min(0),
  followUpsDue: z.number().int().min(0),
});

export type DashboardSummary = z.infer<typeof dashboardSummarySchema>;
