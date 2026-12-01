import { z } from "zod";
import { providerSchema } from "./usage.ts";

export const apiKeyStatusSchema = z.object({
  provider: providerSchema,
  connected: z.boolean(),
  updatedAt: z.iso.datetime().nullable(),
});

export type ApiKeyStatus = z.infer<typeof apiKeyStatusSchema>;

export const apiKeyInputSchema = z.object({
  key: z
    .string()
    .trim()
    .min(10, "This key looks too short")
    .max(500, "This key looks too long")
    .regex(/^\S+$/, "Remove the spaces from the key"),
});

export type ApiKeyInput = z.infer<typeof apiKeyInputSchema>;
