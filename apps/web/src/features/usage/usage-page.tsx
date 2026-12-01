import { useProviderUsage } from "../../api/hooks/use-provider-usage.ts";
import { PageHeader } from "../../components/page-header.tsx";
import { ErrorState, LoadingState } from "../../components/query-states.tsx";
import { errorMessage } from "../../lib/errors.ts";
import { ProviderUsageCard } from "./provider-usage-card.tsx";

function UsageContent() {
  const usage = useProviderUsage();

  if (usage.isPending) return <LoadingState label="Loading usage…" />;
  if (usage.isError) return <ErrorState message={errorMessage(usage.error)} />;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {usage.data.map((providerUsage) => (
          <ProviderUsageCard key={providerUsage.provider} usage={providerUsage} />
        ))}
      </div>
      <p className="mt-4 text-xs text-slate-500">
        The limits shown are example values. Check each provider&apos;s pricing page for the current
        free tier.
      </p>
    </>
  );
}

export function UsagePage() {
  return (
    <>
      <PageHeader title="Usage" description="Free-tier credits used per provider this month." />
      <UsageContent />
    </>
  );
}
