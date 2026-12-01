import type { ProviderUsage } from "@caa/shared";
import { isNearLimit, providerLabels, usageRatio } from "@caa/shared";
import { AlertTriangle } from "lucide-react";
import { Card } from "../../components/card.tsx";
import { Meter } from "../../components/meter.tsx";
import { formatPercent } from "../../lib/format.ts";

interface ProviderUsageCardProps {
  usage: ProviderUsage;
}

export function ProviderUsageCard({ usage }: ProviderUsageCardProps) {
  const label = providerLabels[usage.provider];
  const nearLimit = isNearLimit(usage);
  return (
    <Card title={label}>
      <p className="text-2xl font-semibold tabular-nums">
        {usage.used}
        <span className="text-sm font-normal text-slate-500">
          {" "}
          / {usage.monthlyLimit} {usage.unit}
        </span>
      </p>
      <div className="mt-3 flex items-center gap-3">
        <Meter
          label={`${label} usage`}
          value={usage.used}
          max={usage.monthlyLimit}
          tone={nearLimit ? "amber" : "indigo"}
        />
        <span className="text-xs tabular-nums text-slate-500">
          {formatPercent(usageRatio(usage))}
        </span>
      </div>
      {nearLimit && (
        <p className="mt-3 flex items-start gap-2 text-xs text-amber-800">
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          Close to the free limit. The credit guard stops calls before it is exceeded.
        </p>
      )}
    </Card>
  );
}
