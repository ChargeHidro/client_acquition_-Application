import { scoreCategorySchema } from "@caa/shared";
import { z } from "zod";

export const MAX_FACTS = 15;
export const MAX_ESTIMATES = 6;
export const MAX_UNKNOWNS = 6;
export const MAX_CONTACTS = 6;

export const organizationTypes = [
  "company",
  "industry-association",
  "directory-or-marketplace",
  "news-or-media",
  "government",
  "other",
] as const;

export const sizeBands = ["micro", "small", "medium", "large", "enterprise", "unknown"] as const;

function isWebAddress(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const { protocol } = new URL(value);
  return protocol === "http:" || protocol === "https:";
}

const webAddressSchema = z.string().refine(isWebAddress, { error: "Must be a web address" });

const factSchema = z.object({
  statement: z.string().min(1).describe("The fact in your own words, in one sentence"),
  quote: z
    .string()
    .min(1)
    .describe("The exact words from the page that prove the fact, copied character for character"),
  sourceUrl: webAddressSchema.describe("Address of the page the quote was copied from"),
  supports: scoreCategorySchema.describe("Which part of the lead assessment this fact informs"),
});

const estimateSchema = z.object({
  statement: z.string().min(1).describe("An informed guess, clearly worded as a guess"),
  basis: z.string().min(1).describe("Which facts the guess is based on"),
  supports: scoreCategorySchema,
});

const contactSchema = z.object({
  name: z.string().min(1).describe("Full name exactly as written on the website"),
  title: z.string().min(1).describe("Job title exactly as written on the website"),
  email: z
    .string()
    .nullable()
    .describe("Personal email address only if published on the website next to this person"),
  sourceUrl: webAddressSchema.describe("Address of the page that names this person"),
});

export const companyFindingsSchema = z.object({
  companyName: z.string().min(1).describe("The company's own name as written on its website"),
  organizationType: z
    .enum(organizationTypes)
    .describe("What kind of organization owns this website"),
  summary: z.string().min(1).describe("What the company does, in two sentences or fewer"),
  location: z
    .string()
    .nullable()
    .describe("Where the company is based, only if the website says so"),
  sizeLabel: z
    .string()
    .nullable()
    .describe(
      "Company size as stated on the website, such as '250+ employees'; null if not stated",
    ),
  sizeBand: z.enum(sizeBands).describe("Your estimate of the company's size"),
  likelyNeed: z
    .string()
    .min(1)
    .describe("The software project this company most plausibly needs, as an estimate"),
  facts: z.array(factSchema).describe(`At most ${String(MAX_FACTS)} facts, the most useful first`),
  estimates: z.array(estimateSchema).describe(`At most ${String(MAX_ESTIMATES)} estimates`),
  unknowns: z
    .array(z.string().min(1))
    .describe(`At most ${String(MAX_UNKNOWNS)} important questions the website does not answer`),
  contacts: z
    .array(contactSchema)
    .describe(`At most ${String(MAX_CONTACTS)} decision-makers named on the website`),
});

export type CompanyFindings = z.infer<typeof companyFindingsSchema>;

export type FindingFact = CompanyFindings["facts"][number];

export type FindingContact = CompanyFindings["contacts"][number];

export function trimFindings(findings: CompanyFindings): CompanyFindings {
  return {
    ...findings,
    facts: findings.facts.slice(0, MAX_FACTS),
    estimates: findings.estimates.slice(0, MAX_ESTIMATES),
    unknowns: findings.unknowns.slice(0, MAX_UNKNOWNS),
    contacts: findings.contacts.slice(0, MAX_CONTACTS),
  };
}
