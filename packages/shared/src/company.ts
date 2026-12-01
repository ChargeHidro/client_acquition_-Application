import { z } from "zod";
import { companyChannelSchema, pipelineStageSchema } from "./outreach.ts";
import { leadScoreSchema } from "./scoring.ts";

export const evidenceKinds = ["fact", "estimate", "unknown"] as const;

export const evidenceKindSchema = z.enum(evidenceKinds);

export type EvidenceKind = z.infer<typeof evidenceKindSchema>;

export const evidenceSchema = z.object({
  id: z.string().min(1),
  kind: evidenceKindSchema,
  statement: z.string().min(1),
  sourceUrl: z.url().nullable(),
  quote: z.string().nullable(),
  verified: z.boolean(),
});

export type Evidence = z.infer<typeof evidenceSchema>;

export const emailSources = ["website", "hunter"] as const;

export const contactSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  title: z.string().min(1),
  email: z.email().nullable(),
  emailSource: z.enum(emailSources).nullable(),
  linkedinUrl: z.url().nullable(),
  sourceUrl: z.url().nullable(),
});

export type Contact = z.infer<typeof contactSchema>;

export const reviewStatuses = ["pending", "kept", "rejected"] as const;

export const reviewStatusSchema = z.enum(reviewStatuses);

export type ReviewStatus = z.infer<typeof reviewStatusSchema>;

export const companySchema = z.object({
  id: z.string().min(1),
  researchRunId: z.string().min(1),
  name: z.string().min(1),
  website: z.url(),
  industry: z.string().min(1),
  location: z.string().min(1),
  sizeLabel: z.string().nullable(),
  summary: z.string().min(1),
  likelyNeed: z.string().min(1),
  reviewStatus: reviewStatusSchema,
  score: leadScoreSchema,
  evidence: z.array(evidenceSchema),
  contacts: z.array(contactSchema),
  channels: z.array(companyChannelSchema),
  pipelineStage: pipelineStageSchema,
  nextFollowUpAt: z.iso.datetime().nullable(),
  researchedAt: z.iso.datetime(),
});

export type Company = z.infer<typeof companySchema>;
