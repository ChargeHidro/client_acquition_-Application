import type { Company, Priority } from "@caa/shared";
import { classifyPriority, totalScore } from "@caa/shared";

export const ALL_PRIORITIES = "all";

export type PriorityFilter = Priority | typeof ALL_PRIORITIES;

export interface LeadFilters {
  priority: PriorityFilter;
  query: string;
}

function matchesPriority(company: Company, priority: PriorityFilter): boolean {
  return priority === ALL_PRIORITIES || classifyPriority(totalScore(company.score)) === priority;
}

function matchesQuery(company: Company, query: string): boolean {
  const normalizedQuery = query.trim().toLowerCase();
  if (normalizedQuery === "") return true;
  const searchable = [
    company.name,
    company.location,
    company.industry,
    ...company.contacts.map((contact) => contact.name),
  ];
  return searchable.some((text) => text.toLowerCase().includes(normalizedQuery));
}

export function filterLeads(companies: Company[], filters: LeadFilters): Company[] {
  return companies.filter(
    (company) => matchesPriority(company, filters.priority) && matchesQuery(company, filters.query),
  );
}
