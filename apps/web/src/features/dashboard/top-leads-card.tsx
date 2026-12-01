import { totalScore } from "@caa/shared";
import { Link } from "react-router";
import { useCompanies } from "../../api/hooks/use-companies.ts";
import { reviewCompanyPath, routePaths } from "../../app/route-paths.ts";
import { Card } from "../../components/card.tsx";
import { PriorityBadge } from "../../components/priority-badge.tsx";
import { ErrorState, LoadingState } from "../../components/query-states.tsx";
import { errorMessage } from "../../lib/errors.ts";

const TOP_LEADS_LIMIT = 5;

function TopLeadsList() {
  const pending = useCompanies("pending");

  if (pending.isPending) return <LoadingState />;
  if (pending.isError) return <ErrorState message={errorMessage(pending.error)} />;
  if (pending.data.length === 0) {
    return <p className="text-sm text-slate-500">Nothing is waiting for review.</p>;
  }

  return (
    <ul aria-label="Top leads awaiting review" className="divide-y divide-slate-100">
      {pending.data.slice(0, TOP_LEADS_LIMIT).map((company) => (
        <li key={company.id}>
          <Link
            to={reviewCompanyPath(company.id)}
            className="flex items-center justify-between gap-3 py-3 hover:text-indigo-700"
          >
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{company.name}</span>
              <span className="block text-xs text-slate-500">{company.location}</span>
            </span>
            <PriorityBadge total={totalScore(company.score)} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function TopLeadsCard() {
  return (
    <Card
      title="Top leads awaiting review"
      action={
        <Link
          to={routePaths.review}
          className="text-xs font-medium text-indigo-600 hover:underline"
        >
          Review all
        </Link>
      }
    >
      <TopLeadsList />
    </Card>
  );
}
