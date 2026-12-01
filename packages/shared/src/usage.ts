import { z } from "zod";

export const providers = ["gemini", "google-places", "tavily", "hunter"] as const;

export const providerSchema = z.enum(providers);

export const freeToolSources = ["web-reader", "openstreetmap"] as const;

export type ToolSource = Provider | (typeof freeToolSources)[number];

export type Provider = z.infer<typeof providerSchema>;

export const providerLabels: Record<Provider, string> = {
  gemini: "Gemini",
  "google-places": "Google Places",
  tavily: "Tavily",
  hunter: "Hunter",
};

export const usageUnits = ["requests", "searches", "credits"] as const;

export type UsageUnit = (typeof usageUnits)[number];

export const providerUsageSchema = z.object({
  provider: providerSchema,
  used: z.number().int().min(0),
  monthlyLimit: z.number().int().positive(),
  unit: z.enum(usageUnits),
});

export type ProviderUsage = z.infer<typeof providerUsageSchema>;

export const providerMonthlyLimits: Record<
  Provider,
  Pick<ProviderUsage, "monthlyLimit" | "unit">
> = {
  gemini: { monthlyLimit: 1500, unit: "requests" },
  "google-places": { monthlyLimit: 5000, unit: "requests" },
  tavily: { monthlyLimit: 1000, unit: "credits" },
  hunter: { monthlyLimit: 50, unit: "credits" },
};

export const USAGE_WARNING_RATIO = 0.8;

export function usageRatio(usage: ProviderUsage): number {
  return Math.min(usage.used / usage.monthlyLimit, 1);
}

export function isNearLimit(usage: ProviderUsage): boolean {
  return usageRatio(usage) >= USAGE_WARNING_RATIO;
}
