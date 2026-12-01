import { ArrowLeft, SearchX, Undo2 } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { useCompany, useSetReviewStatus } from "../../api/hooks/use-companies.ts";
import { routePaths } from "../../app/route-paths.ts";
import { Button } from "../../components/button.tsx";
import { EmptyState } from "../../components/empty-state.tsx";
import { LinkButton } from "../../components/link-button.tsx";
import { ErrorState, LoadingState } from "../../components/query-states.tsx";
import { errorMessage, isNotFound } from "../../lib/errors.ts";
import { CompanyDetail } from "../companies/company-detail.tsx";
import { ActivityCard } from "../outreach/activity-card.tsx";
import { OutreachCard } from "../outreach/outreach-card.tsx";

function LeadDetailContent({ companyId }: { companyId: string }) {
  const company = useCompany(companyId);
  const setReviewStatus = useSetReviewStatus();
  const navigate = useNavigate();

  if (company.isPending) return <LoadingState label="Loading lead…" />;
  if (company.isError) {
    if (!isNotFound(company.error)) return <ErrorState message={errorMessage(company.error)} />;
    return (
      <EmptyState
        icon={SearchX}
        title="Lead not found"
        description="This lead does not exist or has been removed."
        action={<LinkButton to={routePaths.leads}>All leads</LinkButton>}
      />
    );
  }

  const moveBackToReview = () => {
    setReviewStatus.mutate(
      { companyId, status: "pending" },
      {
        onSuccess: () => {
          void navigate(routePaths.leads);
        },
      },
    );
  };

  return (
    <div className="space-y-4">
      {setReviewStatus.isError && <ErrorState message={errorMessage(setReviewStatus.error)} />}
      <CompanyDetail
        company={company.data}
        actions={
          <Button
            variant="secondary"
            disabled={setReviewStatus.isPending}
            onClick={moveBackToReview}
          >
            <Undo2 aria-hidden="true" className="size-4" />
            Move back to review
          </Button>
        }
      />
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <OutreachCard company={company.data} />
        </div>
        <ActivityCard companyId={companyId} />
      </div>
    </div>
  );
}

export function LeadDetailPage() {
  const { companyId = "" } = useParams();
  return (
    <>
      <Link
        to={routePaths.leads}
        className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        All leads
      </Link>
      <h1 className="sr-only">Lead details</h1>
      <LeadDetailContent companyId={companyId} />
    </>
  );
}
