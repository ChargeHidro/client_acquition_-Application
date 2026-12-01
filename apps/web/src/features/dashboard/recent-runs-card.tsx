import { Link } from "react-router";
import { useResearchRuns } from "../../api/hooks/use-research-runs.ts";
import { routePaths } from "../../app/route-paths.ts";
import { Card } from "../../components/card.tsx";
import { ErrorState, LoadingState } from "../../components/query-states.tsx";
import { errorMessage } from "../../lib/errors.ts";
import { ResearchRunItem } from "../research/research-run-item.tsx";

const RECENT_RUNS_LIMIT = 3;

function RecentRunsList() {
  const runs = useResearchRuns();

  if (runs.isPending) return <LoadingState />;
  if (runs.isError) return <ErrorState message={errorMessage(runs.error)} />;
  if (runs.data.length === 0) {
    return <p className="text-sm text-slate-500">No research runs yet.</p>;
  }

  return (
    <ul aria-label="Recent research runs" className="divide-y divide-slate-100">
      {runs.data.slice(0, RECENT_RUNS_LIMIT).map((run) => (
        <ResearchRunItem key={run.id} run={run} />
      ))}
    </ul>
  );
}

export function RecentRunsCard() {
  return (
    <Card
      title="Recent research runs"
      action={
        <Link
          to={routePaths.research}
          className="text-xs font-medium text-indigo-600 hover:underline"
        >
          View all
        </Link>
      }
    >
      <RecentRunsList />
    </Card>
  );
}
