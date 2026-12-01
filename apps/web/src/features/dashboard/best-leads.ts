import type { Company } from "@caa/shared";
import { MEDIUM_PRIORITY_MIN_SCORE, isDirectRoute, totalScore } from "@caa/shared";

const BEST_LEADS_LIMIT = 8;

export function reachableBy(company: Company): string | null {
  if (company.channels.some(isDirectRoute)) return "Mobile or WhatsApp";
  if (company.contacts.some((contact) => contact.email !== null)) return "Personal email";
  if (company.channels.some((channel) => channel.kind === "email")) return "Company email";
  if (company.channels.some((channel) => channel.kind === "phone")) return "Office phone";
  return null;
}

export function bestLeads(companies: Company[]): Company[] {
  return companies
    .filter(
      (company) =>
        totalScore(company.score) >= MEDIUM_PRIORITY_MIN_SCORE &&
        company.contacts.length > 0 &&
        reachableBy(company) !== null,
    )
    .sort((first, second) => totalScore(second.score) - totalScore(first.score))
    .slice(0, BEST_LEADS_LIMIT);
}
