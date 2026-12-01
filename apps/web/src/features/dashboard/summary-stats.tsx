import { BellRing, Building2, ClipboardCheck, Flame, Star, UserCheck } from "lucide-react";
import { useDashboardSummary } from "../../api/hooks/use-dashboard.ts";
import { ErrorState, LoadingState } from "../../components/query-states.tsx";
import { StatCard } from "../../components/stat-card.tsx";
import { errorMessage } from "../../lib/errors.ts";

export function SummaryStats() {
  const summary = useDashboardSummary();

  if (summary.isPending) return <LoadingState label="Loading summary…" />;
  if (summary.isError) return <ErrorState message={errorMessage(summary.error)} />;

  const stats = summary.data;
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
      <StatCard label="Companies researched" value={stats.companiesResearched} icon={Building2} />
      <StatCard label="Awaiting review" value={stats.awaitingReview} icon={ClipboardCheck} />
      <StatCard label="High priority" value={stats.highPriorityLeads} icon={Flame} />
      <StatCard label="Leads kept" value={stats.keptLeads} icon={Star} />
      <StatCard label="Decision-makers found" value={stats.decisionMakersFound} icon={UserCheck} />
      <StatCard label="Follow-ups due" value={stats.followUpsDue} icon={BellRing} />
    </div>
  );
}
