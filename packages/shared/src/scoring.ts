import { z } from "zod";

export const scoreCategories = [
  "businessRelevance",
  "softwareRequirement",
  "buyingSignals",
  "decisionMaker",
  "budgetSuitability",
] as const;

export const scoreCategorySchema = z.enum(scoreCategories);

export type ScoreCategory = z.infer<typeof scoreCategorySchema>;

export const scoreCategoryMaxPoints: Record<ScoreCategory, number> = {
  businessRelevance: 25,
  softwareRequirement: 25,
  buyingSignals: 20,
  decisionMaker: 15,
  budgetSuitability: 15,
};

export const scoreCategoryLabels: Record<ScoreCategory, string> = {
  businessRelevance: "Business relevance",
  softwareRequirement: "Software requirement",
  buyingSignals: "Buying signals",
  decisionMaker: "Decision-maker identified",
  budgetSuitability: "Budget suitability",
};

export const categoryScoreSchema = z.object({
  category: scoreCategorySchema,
  points: z.number().int().min(0),
  reason: z.string().min(1),
});

export type CategoryScore = z.infer<typeof categoryScoreSchema>;

export const leadScoreSchema = z.array(categoryScoreSchema).length(scoreCategories.length);

export type LeadScore = z.infer<typeof leadScoreSchema>;

export const HIGH_PRIORITY_MIN_SCORE = 80;
export const MEDIUM_PRIORITY_MIN_SCORE = 60;

export const priorities = ["high", "medium", "low"] as const;

export type Priority = (typeof priorities)[number];

export const priorityLabels: Record<Priority, string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

export function cappedPoints(score: CategoryScore): number {
  return Math.min(score.points, scoreCategoryMaxPoints[score.category]);
}

export function totalScore(score: LeadScore): number {
  return score.reduce((sum, categoryScore) => sum + cappedPoints(categoryScore), 0);
}

export function classifyPriority(total: number): Priority {
  if (total >= HIGH_PRIORITY_MIN_SCORE) return "high";
  if (total >= MEDIUM_PRIORITY_MIN_SCORE) return "medium";
  return "low";
}
