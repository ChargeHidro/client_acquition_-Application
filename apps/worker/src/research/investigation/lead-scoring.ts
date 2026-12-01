import type { CategoryScore, LeadScore, ResearchTarget, ScoreCategory } from "@caa/shared";
import { isDirectRoute, scoreCategories } from "@caa/shared";
import { isSeniorTitle } from "../../lib/decision-makers.ts";
import { areaNamesForMatching } from "../discovery-plan.ts";
import type { FoundChannel, FoundContact } from "../research-services.ts";
import type { CompanyFindings, organizationTypes, sizeBands } from "./company-findings.ts";
import type { CheckedFact } from "./fact-verification.ts";
import { normalizeForMatching } from "./fact-verification.ts";

type SizeBand = (typeof sizeBands)[number];
type OrganizationType = (typeof organizationTypes)[number];

const RELEVANCE_POINTS_BY_FACTS = [5, 15, 20];
const LOCATION_CONFIRMED_POINTS = 5;
const SOFTWARE_POINTS_BY_FACTS = [0, 10, 18, 25];
const SIGNAL_POINTS_BY_FACTS = [0, 10, 15, 20];
const NAMED_DECISION_MAKER_POINTS = 10;
const REACHABLE_DECISION_MAKER_POINTS = 15;
const UNCONFIRMED_SIZE_MAX_POINTS = 7;

const BUDGET_POINTS_BY_SIZE: Record<SizeBand, number> = {
  micro: 5,
  small: 15,
  medium: 15,
  large: 8,
  enterprise: 2,
  unknown: 7,
};

const SIZE_DESCRIPTIONS: Record<SizeBand, string> = {
  micro: "a very small business that may not afford a custom project",
  small: "a small company, a good size for a custom project",
  medium: "a mid-size company, a good size for a custom project",
  large: "a large company that may prefer bigger vendors",
  enterprise: "an enterprise that usually buys from big vendors",
  unknown: "a company of unknown size",
};

interface ScoreInput {
  findings: CompanyFindings;
  facts: CheckedFact[];
  contacts: FoundContact[];
  channels: FoundChannel[];
  target: ResearchTarget;
}

function pointsFor(table: number[], count: number): number {
  return table[Math.min(count, table.length - 1)] ?? 0;
}

function verifiedFacts(facts: CheckedFact[], category: ScoreCategory): CheckedFact[] {
  return facts.filter((fact) => fact.verified && fact.supports === category);
}

function factCount(count: number): string {
  return count === 1 ? "1 verified fact" : `${String(count)} verified facts`;
}

function isInTargetArea(facts: CheckedFact[], target: ResearchTarget): boolean {
  const areas = areaNamesForMatching(target.area).map(normalizeForMatching);
  return facts.some(
    (fact) =>
      fact.verified && areas.some((area) => normalizeForMatching(fact.quote).includes(area)),
  );
}

function businessRelevance({ facts, target }: ScoreInput): CategoryScore {
  const count = verifiedFacts(facts, "businessRelevance").length;
  const located = isInTargetArea(facts, target);
  const points =
    pointsFor(RELEVANCE_POINTS_BY_FACTS, count) + (located ? LOCATION_CONFIRMED_POINTS : 0);
  const where = located
    ? `the website confirms it is in ${target.area}`
    : `its location in ${target.area} is not confirmed`;
  return {
    category: "businessRelevance",
    points,
    reason: `${factCount(count)} about what the company does; ${where}.`,
  };
}

function countedCategory(
  category: "softwareRequirement" | "buyingSignals",
  table: number[],
  about: string,
  { facts }: ScoreInput,
): CategoryScore {
  const count = verifiedFacts(facts, category).length;
  return {
    category,
    points: pointsFor(table, count),
    reason:
      count === 0 ? `No verified facts about ${about}.` : `${factCount(count)} about ${about}.`,
  };
}

interface DecisionMakerInput {
  contacts: FoundContact[];
  channels: Pick<FoundChannel, "kind" | "value">[];
}

export function decisionMakerScore({ contacts, channels }: DecisionMakerInput): CategoryScore {
  if (contacts.length === 0) {
    return {
      category: "decisionMaker",
      points: 0,
      reason: "The website does not name a decision-maker.",
    };
  }
  const names = contacts.map((contact) => `${contact.name} (${contact.title})`).join(", ");
  if (contacts.some((contact) => contact.email !== null)) {
    return {
      category: "decisionMaker",
      points: REACHABLE_DECISION_MAKER_POINTS,
      reason: `Named on the website with a published email: ${names}.`,
    };
  }
  const isSenior = contacts.some((contact) => isSeniorTitle(contact.title));
  if (isSenior && channels.some(isDirectRoute)) {
    return {
      category: "decisionMaker",
      points: REACHABLE_DECISION_MAKER_POINTS,
      reason: `Named on the website: ${names}. A mobile or WhatsApp number is published.`,
    };
  }
  return {
    category: "decisionMaker",
    points: NAMED_DECISION_MAKER_POINTS,
    reason: `Named on the website: ${names}. No personal email or mobile number is published.`,
  };
}

function budgetSuitability({ findings, facts }: ScoreInput): CategoryScore {
  const sizePoints = BUDGET_POINTS_BY_SIZE[findings.sizeBand];
  const confirmed = verifiedFacts(facts, "budgetSuitability").length > 0;
  const points = confirmed ? sizePoints : Math.min(sizePoints, UNCONFIRMED_SIZE_MAX_POINTS);
  const basis = confirmed
    ? "based on verified facts about its size"
    : "an estimate, because the website does not confirm its size";
  return {
    category: "budgetSuitability",
    points,
    reason: `Looks like ${SIZE_DESCRIPTIONS[findings.sizeBand]} (${basis}).`,
  };
}

const NON_COMPANY_LABELS: Record<Exclude<OrganizationType, "company">, string> = {
  "industry-association": "an industry association",
  "directory-or-marketplace": "a directory or marketplace",
  "news-or-media": "a news or media site",
  government: "a government body",
  other: "an organization that is not a company",
};

function notACompany(organizationType: Exclude<OrganizationType, "company">): LeadScore {
  const owner = NON_COMPANY_LABELS[organizationType];
  return scoreCategories.map((category) => ({
    category,
    points: 0,
    reason: `The website belongs to ${owner}, not a company that would buy a project.`,
  }));
}

export function scoreLead(input: ScoreInput): LeadScore {
  const { organizationType } = input.findings;
  if (organizationType !== "company") return notACompany(organizationType);
  return [
    businessRelevance(input),
    countedCategory(
      "softwareRequirement",
      SOFTWARE_POINTS_BY_FACTS,
      "work that software could improve",
      input,
    ),
    countedCategory("buyingSignals", SIGNAL_POINTS_BY_FACTS, "growth or buying signals", input),
    decisionMakerScore(input),
    budgetSuitability(input),
  ];
}
