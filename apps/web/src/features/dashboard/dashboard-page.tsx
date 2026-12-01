import { Plus } from "lucide-react";
import { routePaths } from "../../app/route-paths.ts";
import { LinkButton } from "../../components/link-button.tsx";
import { PageHeader } from "../../components/page-header.tsx";
import { BestLeadsCard } from "./best-leads-card.tsx";
import { FollowUpsCard } from "./follow-ups-card.tsx";
import { RecentRunsCard } from "./recent-runs-card.tsx";
import { SummaryStats } from "./summary-stats.tsx";
import { TopLeadsCard } from "./top-leads-card.tsx";

export function DashboardPage() {
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Your research activity and leads at a glance."
        action={
          <LinkButton to={routePaths.research}>
            <Plus aria-hidden="true" className="size-4" />
            New research
          </LinkButton>
        }
      />
      <SummaryStats />
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <BestLeadsCard />
        <FollowUpsCard />
        <TopLeadsCard />
        <RecentRunsCard />
      </div>
    </>
  );
}
