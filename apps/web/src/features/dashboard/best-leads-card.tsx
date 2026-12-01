import { totalScore } from "@caa/shared";
import { Link } from "react-router";
import { useCompanies } from "../../api/hooks/use-companies.ts";
import { leadDetailPath, reviewCompanyPath } from "../../app/route-paths.ts";
import { Card } from "../../components/card.tsx";
import { PriorityBadge } from "../../components/priority-badge.tsx";
import { ErrorState, LoadingState } from "../../components/query-states.tsx";
import { errorMessage } from "../../lib/errors.ts";
import { bestLeads, reachableBy } from "./best-leads.ts";

function BestLeadsList() {
  const pending = useCompanies("pending");
  const kept = useCompanies("kept");

  if (pending.isPending || kept.isPending) return <LoadingState />;
  if (pending.isError) return <ErrorState message={errorMessage(pending.error)} />;
  if (kept.isError) return <ErrorState message={errorMessage(kept.error)} />;

  const leads = bestLeads([...pending.data, ...kept.data]);
  if (leads.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        No lead scores 60+ with a named decision-maker and a way to reach them yet.
      </p>
    );
  }

  return (
    <ul aria-label="Best leads to contact" className="divide-y divide-slate-100">
      {leads.map((company) => {
        const [contact] = company.contacts;
        const path =
          company.reviewStatus === "kept"
            ? leadDetailPath(company.id)
            : reviewCompanyPath(company.id);
        return (
          <li key={company.id}>
            <Link
              to={path}
              className="flex items-center justify-between gap-3 py-3 hover:text-indigo-700"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{company.name}</span>
                <span className="block text-xs text-slate-500">
                  {contact === undefined ? "" : `${contact.name}, ${contact.title} · `}
                  {reachableBy(company)} · {company.location}
                </span>
              </span>
              <PriorityBadge total={totalScore(company.score)} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function BestLeadsCard() {
  return (
    <Card title="Best leads to contact">
      <BestLeadsList />
    </Card>
  );
}
