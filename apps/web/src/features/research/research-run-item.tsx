import type { ResearchRun } from "@caa/shared";
import { serviceLabels } from "@caa/shared";
import { Meter } from "../../components/meter.tsx";
import { formatDateTime, formatLakh } from "../../lib/format.ts";
import { RunStatusBadge } from "./run-status-badge.tsx";

interface ResearchRunItemProps {
  run: ResearchRun;
}

export function ResearchRunItem({ run }: ResearchRunItemProps) {
  const { target } = run;
  const title = `${target.industry} · ${target.area}`;
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">{title}</p>
          <p className="text-xs text-slate-500">
            {serviceLabels[target.service]} · min {formatLakh(target.minimumProjectValueLakh)} ·{" "}
            started {formatDateTime(run.createdAt)}
          </p>
        </div>
        <RunStatusBadge status={run.status} />
      </div>
      <div className="mt-3 flex items-center gap-3">
        <Meter
          label={`Progress of ${title}`}
          value={run.companiesProcessed}
          max={target.companyCount}
          tone={run.status === "completed" ? "green" : "indigo"}
        />
        <span className="shrink-0 text-xs tabular-nums text-slate-500">
          {run.companiesProcessed} of {target.companyCount} companies
        </span>
      </div>
      {run.error !== null && <p className="mt-2 text-xs text-rose-700">{run.error}</p>}
    </li>
  );
}
