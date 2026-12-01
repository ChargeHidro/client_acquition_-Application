import type { ReviewStatus } from "@caa/shared";
import { Check, ClipboardCheck, X } from "lucide-react";
import { useSearchParams } from "react-router";
import { useCompanies, useSetReviewStatus } from "../../api/hooks/use-companies.ts";
import { reviewSelectionParam, routePaths } from "../../app/route-paths.ts";
import { Button } from "../../components/button.tsx";
import { EmptyState } from "../../components/empty-state.tsx";
import { LinkButton } from "../../components/link-button.tsx";
import { PageHeader } from "../../components/page-header.tsx";
import { ErrorState, LoadingState } from "../../components/query-states.tsx";
import { errorMessage } from "../../lib/errors.ts";
import { CompanyDetail } from "../companies/company-detail.tsx";
import { ReviewQueue } from "./review-queue.tsx";

function ReviewContent() {
  const pending = useCompanies("pending");
  const setReviewStatus = useSetReviewStatus();
  const [searchParams, setSearchParams] = useSearchParams();

  if (pending.isPending) return <LoadingState label="Loading companies…" />;
  if (pending.isError) return <ErrorState message={errorMessage(pending.error)} />;

  const requestedId = searchParams.get(reviewSelectionParam);
  const selected = pending.data.find((company) => company.id === requestedId) ?? pending.data[0];

  if (!selected) {
    return (
      <EmptyState
        icon={ClipboardCheck}
        title="Nothing to review"
        description="Companies found by the research agent will wait here for your decision."
        action={<LinkButton to={routePaths.research}>New research</LinkButton>}
      />
    );
  }

  const selectCompany = (companyId: string) => {
    setSearchParams({ [reviewSelectionParam]: companyId });
  };

  const decide = (status: ReviewStatus) => {
    setReviewStatus.mutate(
      { companyId: selected.id, status },
      {
        onSuccess: () => {
          setSearchParams({});
        },
      },
    );
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[20rem_1fr]">
      <ReviewQueue companies={pending.data} selectedId={selected.id} onSelect={selectCompany} />
      <div className="min-w-0 space-y-4">
        {setReviewStatus.isError && <ErrorState message={errorMessage(setReviewStatus.error)} />}
        <CompanyDetail
          company={selected}
          actions={
            <>
              <Button
                disabled={setReviewStatus.isPending}
                onClick={() => {
                  decide("kept");
                }}
              >
                <Check aria-hidden="true" className="size-4" />
                Keep lead
              </Button>
              <Button
                variant="danger"
                disabled={setReviewStatus.isPending}
                onClick={() => {
                  decide("rejected");
                }}
              >
                <X aria-hidden="true" className="size-4" />
                Reject
              </Button>
            </>
          }
        />
      </div>
    </div>
  );
}

export function ReviewPage() {
  return (
    <>
      <PageHeader
        title="Review"
        description="Check researched companies, their evidence and scores, then keep or reject them."
      />
      <ReviewContent />
    </>
  );
}
