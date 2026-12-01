import { z } from "zod";
import { MAX_COMPANIES_PER_RUN } from "./research.ts";
import { serviceTypeSchema } from "./services.ts";

export const MAX_PORTFOLIO_LINKS = 10;

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your name").max(80),
  businessName: z.string().trim().max(80),
  positioning: z.string().trim().max(500, "Keep it under 500 characters"),
  offer: z.string().trim().max(300, "Keep it under 300 characters").default(""),
  services: z.array(serviceTypeSchema).min(1, "Choose at least one service"),
  portfolioLinks: z
    .array(z.url("Each portfolio link must be a full URL"))
    .max(MAX_PORTFOLIO_LINKS, `Add at most ${String(MAX_PORTFOLIO_LINKS)} links`),
  hunterMinimumScore: z
    .number("Enter a score")
    .int("Use a whole number")
    .min(0, "Minimum is 0")
    .max(100, "Maximum is 100"),
  defaultCompanyCount: z
    .number("Enter a number")
    .int("Use a whole number")
    .min(1, "Minimum is 1")
    .max(MAX_COMPANIES_PER_RUN, `Maximum is ${String(MAX_COMPANIES_PER_RUN)}`),
});

export type Profile = z.infer<typeof profileSchema>;

export const DEFAULT_HUNTER_MINIMUM_SCORE = 70;
export const DEFAULT_COMPANY_COUNT = 20;
