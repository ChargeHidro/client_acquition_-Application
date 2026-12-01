import { pipelineStageLabels } from "@caa/shared";
import { Link } from "react-router";
import { useFollowUpsDue } from "../../api/hooks/use-outreach.ts";
import { leadDetailPath } from "../../app/route-paths.ts";
import { Badge } from "../../components/badge.tsx";
import { Card } from "../../components/card.tsx";
import { ErrorState, LoadingState } from "../../components/query-states.tsx";
import { errorMessage } from "../../lib/errors.ts";
import { formatDateTime } from "../../lib/format.ts";

function FollowUpsList() {
  const due = useFollowUpsDue();

  if (due.isPending) return <LoadingState />;
  if (due.isError) return <ErrorState message={errorMessage(due.error)} />;
  if (due.data.length === 0) {
    return <p className="text-sm text-slate-500">No follow-ups are due.</p>;
  }

  return (
    <ul aria-label="Follow-ups due" className="divide-y divide-slate-100">
      {due.data.map((company) => (
        <li key={company.id}>
          <Link
            to={leadDetailPath(company.id)}
            className="flex items-center justify-between gap-3 py-3 hover:text-indigo-700"
          >
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{company.name}</span>
              <span className="block text-xs text-slate-500">
                {company.nextFollowUpAt === null
                  ? ""
                  : `Due since ${formatDateTime(company.nextFollowUpAt)}`}
              </span>
            </span>
            <Badge tone="amber">{pipelineStageLabels[company.pipelineStage]}</Badge>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function FollowUpsCard() {
  return (
    <Card title="Follow-ups due">
      <FollowUpsList />
    </Card>
  );
}
