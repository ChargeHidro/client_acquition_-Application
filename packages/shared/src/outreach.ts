import { z } from "zod";

export const channelKinds = ["email", "phone", "whatsapp", "linkedin", "contact-page"] as const;

export const channelKindSchema = z.enum(channelKinds);

export type ChannelKind = z.infer<typeof channelKindSchema>;

export const companyChannelSchema = z.object({
  id: z.string().min(1),
  kind: channelKindSchema,
  value: z.string().min(1),
  sourceUrl: z.url(),
});

export type CompanyChannel = z.infer<typeof companyChannelSchema>;

const INDIAN_MOBILE_NUMBER = /^\+?91[6-9]\d{9}$/;

export function isIndianMobile(phone: string): boolean {
  return INDIAN_MOBILE_NUMBER.test(phone.replace(/[\s-]/g, ""));
}

export function isDirectRoute(channel: { kind: ChannelKind; value: string }): boolean {
  return channel.kind === "whatsapp" || (channel.kind === "phone" && isIndianMobile(channel.value));
}

export const pipelineStages = [
  "new",
  "contacted",
  "replied",
  "meeting",
  "proposal",
  "won",
  "lost",
] as const;

export const pipelineStageSchema = z.enum(pipelineStages);

export type PipelineStage = z.infer<typeof pipelineStageSchema>;

export const pipelineStageLabels: Record<PipelineStage, string> = {
  new: "New",
  contacted: "Contacted",
  replied: "Replied",
  meeting: "Meeting",
  proposal: "Proposal",
  won: "Won",
  lost: "Lost",
};

export const STAGES_WITHOUT_FOLLOW_UP: readonly PipelineStage[] = [
  "replied",
  "meeting",
  "proposal",
  "won",
  "lost",
];

export const draftStatuses = ["idle", "drafting", "failed"] as const;

export const draftStatusSchema = z.enum(draftStatuses);

export type DraftStatus = z.infer<typeof draftStatusSchema>;

export const outreachChannels = ["email", "linkedin", "whatsapp"] as const;

export const outreachChannelSchema = z.enum(outreachChannels);

export type OutreachChannel = z.infer<typeof outreachChannelSchema>;

export const outreachChannelLabels: Record<OutreachChannel, string> = {
  email: "Email",
  linkedin: "LinkedIn note",
  whatsapp: "WhatsApp",
};

export const FIRST_MESSAGE_STEP = 0;
export const LAST_FOLLOW_UP_STEP = 3;
export const FOLLOW_UP_DAYS_AFTER_STEP = [3, 4, 7] as const;
export const LINKEDIN_NOTE_MAX_CHARS = 300;

const DAY_MS = 24 * 60 * 60 * 1000;

export const outreachStepSchema = z.number().int().min(FIRST_MESSAGE_STEP).max(LAST_FOLLOW_UP_STEP);

export function stepLabel(step: number): string {
  return step === FIRST_MESSAGE_STEP ? "First message" : `Follow-up ${String(step)}`;
}

export const outreachDraftSchema = z.object({
  id: z.string().min(1),
  step: outreachStepSchema,
  channel: outreachChannelSchema,
  subject: z.string().nullable(),
  body: z.string().min(1),
  status: z.enum(["draft", "sent"]),
  sentAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});

export type OutreachDraft = z.infer<typeof outreachDraftSchema>;

export const activityKinds = ["note", "stage-changed", "message-sent", "drafts-created"] as const;

export const leadActivitySchema = z.object({
  id: z.string().min(1),
  kind: z.enum(activityKinds),
  body: z.string().min(1),
  createdAt: z.iso.datetime(),
});

export type LeadActivity = z.infer<typeof leadActivitySchema>;

export const outreachStateSchema = z.object({
  draftStatus: draftStatusSchema,
  draftError: z.string().nullable(),
  drafts: z.array(outreachDraftSchema),
  activities: z.array(leadActivitySchema),
});

export type OutreachState = z.infer<typeof outreachStateSchema>;

export const draftRequestSchema = z.object({ step: outreachStepSchema });

export const draftUpdateSchema = z.object({
  subject: z.string().trim().min(1).max(200).nullable(),
  body: z.string().trim().min(1, "The message is empty").max(5000),
});

export type DraftUpdate = z.infer<typeof draftUpdateSchema>;

export const stageUpdateSchema = z.object({ stage: pipelineStageSchema });

export const noteInputSchema = z.object({
  body: z.string().trim().min(1, "Write a note first").max(2000),
});

export function nextFollowUpAt(step: number, sentAt: Date): Date | null {
  const days = FOLLOW_UP_DAYS_AFTER_STEP[step];
  if (days === undefined) return null;
  return new Date(sentAt.getTime() + days * DAY_MS);
}
