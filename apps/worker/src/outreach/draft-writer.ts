import type { OutreachChannel } from "@caa/shared";
import { FIRST_MESSAGE_STEP, LINKEDIN_NOTE_MAX_CHARS, serviceLabels, stepLabel } from "@caa/shared";
import type { LanguageModel } from "ai";
import { NoObjectGeneratedError, NoOutputGeneratedError, Output, generateText } from "ai";
import { z } from "zod";
import { ResearchError } from "../research/research-services.ts";
import type { OutreachContext } from "./outreach-context.ts";

const MAX_OUTPUT_TOKENS = 4_096;
const MODEL_RETRIES = 1;
const TIMEOUT_MS = 90_000;
const URL_PATTERN = /https?:\/\/[^\s)>\]]+/gi;
const SENTENCE_END = /[.!?](?=\s|$)/g;
const UNUSABLE_DRAFT_MESSAGE = "The drafts could not be written. Try again.";
const FOREIGN_LINK_MESSAGE =
  "The draft included a link that is not yours or the company's, so it was not saved. Try again.";

const firstMessagesSchema = z.object({
  emailSubject: z.string().min(1).describe("Email subject, at most 8 words"),
  emailBody: z.string().min(1).describe("Email body, 80 to 140 words, ending with the signature"),
  linkedinNote: z
    .string()
    .min(1)
    .describe("LinkedIn connection note, under 250 characters, no links"),
  whatsappMessage: z.string().min(1).describe("WhatsApp message, 40 to 70 words"),
});

const followUpSchema = z.object({
  emailSubject: z.string().min(1).describe("Email subject, at most 8 words"),
  emailBody: z.string().min(1).describe("Follow-up email body, 40 to 80 words"),
  whatsappMessage: z.string().min(1).describe("Follow-up WhatsApp message, 25 to 50 words"),
});

export interface WrittenDraft {
  channel: OutreachChannel;
  subject: string | null;
  body: string;
}

const INSTRUCTIONS = `You write short, honest outreach messages for an independent software developer in India who builds custom software for small and mid-size companies.

Rules:
- Use only the facts you are given. Never invent results, past clients, numbers, problems or compliments.
- Mention one or two specific verified facts so the reader can see you looked at their business.
- Present the likely software need as a possibility, never as a claim about their problems.
- Plain, warm, professional Indian business English. No hype, no buzzwords, no emojis in email.
- Address the named person by full name, with no Mr. or Ms. If nobody is named, greet the company team.
- One clear, small ask. If the developer states an offer, end with that offer; otherwise ask for a 15-minute call.
- If no portfolio links are given, do not mention a portfolio or past projects at all.
- The email ends with one line saying they can reply "no" and you will not write again, then the signature: the developer's name, business name if any, and at most one portfolio link.
- Use no links other than the developer's portfolio links.
- Follow-ups are shorter, refer to the earlier message, add one new useful thought, and never pressure or guilt the reader.`;

function contextBlock(context: OutreachContext): string {
  const { profile, company, verifiedFacts, recipient } = context;
  return `Developer:
- Name: ${profile.fullName}
- Business: ${profile.businessName === "" ? "(none)" : profile.businessName}
- Positioning: ${profile.positioning === "" ? "(not given)" : profile.positioning}
- Offer: ${profile.offer === "" ? "(not given)" : profile.offer}
- Services: ${profile.services.map((service) => serviceLabels[service]).join(", ")}
- Portfolio links: ${profile.portfolioLinks.length === 0 ? "(none)" : profile.portfolioLinks.join(", ")}

Company: ${company.name} (${company.website}), ${company.location}
What they do: ${company.summary}
Likely software need (an estimate, not a fact): ${company.likelyNeed}
Verified facts from their website:
${verifiedFacts.length === 0 ? "- (none)" : verifiedFacts.map((fact) => `- ${fact}`).join("\n")}
Person to address: ${recipient === null ? "(nobody named)" : `${recipient.name}, ${recipient.title}`}`;
}

function earlierMessages(context: OutreachContext): string {
  return context.sentMessages
    .map(
      (message) =>
        `[${stepLabel(message.step)}, ${message.channel}]${message.subject === null ? "" : ` Subject: ${message.subject}`}\n${message.body}`,
    )
    .join("\n\n");
}

export function allowedLinks(context: OutreachContext): string[] {
  return [...context.profile.portfolioLinks, context.company.website];
}

function normalizedLink(link: string): string {
  return link
    .toLowerCase()
    .replace(/[.,;:!?]+$/, "")
    .replace(/\/$/, "");
}

export function hasForeignLink(text: string, allowed: string[]): boolean {
  const allowedSet = new Set(allowed.map(normalizedLink));
  const links = text.match(URL_PATTERN) ?? [];
  return links.some((link) => !allowedSet.has(normalizedLink(link)));
}

export function fitLinkedInNote(note: string): string {
  const trimmed = note.trim();
  if (trimmed.length <= LINKEDIN_NOTE_MAX_CHARS) return trimmed;
  const window = trimmed.slice(0, LINKEDIN_NOTE_MAX_CHARS);
  const ends = [...window.matchAll(SENTENCE_END)];
  const lastEnd = ends.at(-1);
  return lastEnd === undefined ? window.trimEnd() : window.slice(0, lastEnd.index + 1);
}

function checkedDrafts(drafts: WrittenDraft[], context: OutreachContext): WrittenDraft[] {
  const allowed = allowedLinks(context);
  const texts = drafts.flatMap((draft) => [draft.subject ?? "", draft.body]);
  if (texts.some((text) => hasForeignLink(text, allowed))) {
    throw new ResearchError(FOREIGN_LINK_MESSAGE);
  }
  return drafts;
}

async function writeFirstMessages(
  model: LanguageModel,
  context: OutreachContext,
): Promise<WrittenDraft[]> {
  const { output } = await generateText({
    model,
    instructions: INSTRUCTIONS,
    prompt: `${contextBlock(context)}\n\nWrite the first message for each channel: email, LinkedIn connection note and WhatsApp.`,
    output: Output.object({ schema: firstMessagesSchema }),
    maxRetries: MODEL_RETRIES,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    timeout: { totalMs: TIMEOUT_MS },
  });
  return [
    { channel: "email", subject: output.emailSubject.trim(), body: output.emailBody.trim() },
    { channel: "linkedin", subject: null, body: fitLinkedInNote(output.linkedinNote) },
    { channel: "whatsapp", subject: null, body: output.whatsappMessage.trim() },
  ];
}

async function writeFollowUp(
  model: LanguageModel,
  context: OutreachContext,
  step: number,
): Promise<WrittenDraft[]> {
  const { output } = await generateText({
    model,
    instructions: INSTRUCTIONS,
    prompt: `${contextBlock(context)}\n\nMessages already sent, with no reply yet:\n${earlierMessages(context)}\n\nWrite ${stepLabel(step).toLowerCase()} for email and WhatsApp.`,
    output: Output.object({ schema: followUpSchema }),
    maxRetries: MODEL_RETRIES,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    timeout: { totalMs: TIMEOUT_MS },
  });
  return [
    { channel: "email", subject: output.emailSubject.trim(), body: output.emailBody.trim() },
    { channel: "whatsapp", subject: null, body: output.whatsappMessage.trim() },
  ];
}

export async function writeDrafts(
  model: LanguageModel,
  context: OutreachContext,
  step: number,
): Promise<WrittenDraft[]> {
  try {
    const drafts =
      step === FIRST_MESSAGE_STEP
        ? await writeFirstMessages(model, context)
        : await writeFollowUp(model, context, step);
    return checkedDrafts(drafts, context);
  } catch (error) {
    if (NoObjectGeneratedError.isInstance(error) || NoOutputGeneratedError.isInstance(error)) {
      throw new ResearchError(UNUSABLE_DRAFT_MESSAGE, { cause: error });
    }
    throw error;
  }
}
