import { Search } from "lucide-react";
import { useResearchRuns } from "../../api/hooks/use-research-runs.ts";
import { Card } from "../../components/card.tsx";
import { EmptyState } from "../../components/empty-state.tsx";
import { ErrorState, LoadingState } from "../../components/query-states.tsx";
import { errorMessage } from "../../lib/errors.ts";
import { ResearchRunItem } from "./research-run-item.tsx";

export function ResearchRunList() {
  const runs = useResearchRuns();

  if (runs.isPending) return <LoadingState label="Loading research runs…" />;
  if (runs.isError) return <ErrorState message={errorMessage(runs.error)} />;
  if (runs.data.length === 0) {
    return (
      <EmptyState
        icon={Search}
        title="No research runs yet"
        description="Start a run above. Its live progress will appear here."
      />
    );
  }

  return (
    <Card title="Research runs">
      <ul aria-label="Research runs" className="divide-y divide-slate-100">
        {runs.data.map((run) => (
          <ResearchRunItem key={run.id} run={run} />
        ))}
      </ul>
    </Card>
  );
}
