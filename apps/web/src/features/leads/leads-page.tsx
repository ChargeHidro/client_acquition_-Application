import type { Priority } from "@caa/shared";
import { priorities, priorityLabels } from "@caa/shared";
import { SearchX, Users } from "lucide-react";
import { useState } from "react";
import { useCompanies } from "../../api/hooks/use-companies.ts";
import { routePaths } from "../../app/route-paths.ts";
import { EmptyState } from "../../components/empty-state.tsx";
import { inputClasses } from "../../components/form-styles.ts";
import { LinkButton } from "../../components/link-button.tsx";
import { PageHeader } from "../../components/page-header.tsx";
import { ErrorState, LoadingState } from "../../components/query-states.tsx";
import { errorMessage } from "../../lib/errors.ts";
import type { PriorityFilter } from "./filter-leads.ts";
import { ALL_PRIORITIES, filterLeads } from "./filter-leads.ts";
import { LeadsTable } from "./leads-table.tsx";

function isPriority(value: string): value is Priority {
  return priorities.some((priority) => priority === value);
}

function toPriorityFilter(value: string): PriorityFilter {
  return isPriority(value) ? value : ALL_PRIORITIES;
}

function LeadsContent() {
  const kept = useCompanies("kept");
  const [priority, setPriority] = useState<PriorityFilter>(ALL_PRIORITIES);
  const [query, setQuery] = useState("");

  if (kept.isPending) return <LoadingState label="Loading leads…" />;
  if (kept.isError) return <ErrorState message={errorMessage(kept.error)} />;
  if (kept.data.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No leads yet"
        description="Leads you keep during review will be listed here with their contacts."
        action={<LinkButton to={routePaths.review}>Go to review</LinkButton>}
      />
    );
  }

  const visibleLeads = filterLeads(kept.data, { priority, query });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          aria-label="Search leads"
          placeholder="Search company, place or person"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
          className={`${inputClasses} max-w-xs`}
        />
        <select
          aria-label="Filter by priority"
          value={priority}
          onChange={(event) => {
            setPriority(toPriorityFilter(event.target.value));
          }}
          className={`${inputClasses} w-auto`}
        >
          <option value={ALL_PRIORITIES}>All priorities</option>
          {priorities.map((option) => (
            <option key={option} value={option}>
              {priorityLabels[option]} priority
            </option>
          ))}
        </select>
      </div>

      {visibleLeads.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No leads match"
          description="Try a different search or priority filter."
        />
      ) : (
        <LeadsTable companies={visibleLeads} />
      )}
    </div>
  );
}

export function LeadsPage() {
  return (
    <>
      <PageHeader
        title="Leads"
        description="Companies and decision-makers you have decided to pursue."
      />
      <LeadsContent />
    </>
  );
}
