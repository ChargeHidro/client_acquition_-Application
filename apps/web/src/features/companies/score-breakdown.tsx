import type { LeadScore } from "@caa/shared";
import { cappedPoints, scoreCategoryLabels, scoreCategoryMaxPoints } from "@caa/shared";
import { Meter } from "../../components/meter.tsx";

interface ScoreBreakdownProps {
  score: LeadScore;
}

export function ScoreBreakdown({ score }: ScoreBreakdownProps) {
  return (
    <ul className="space-y-4">
      {score.map((categoryScore) => {
        const label = scoreCategoryLabels[categoryScore.category];
        const maxPoints = scoreCategoryMaxPoints[categoryScore.category];
        const points = cappedPoints(categoryScore);
        return (
          <li key={categoryScore.category}>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
              <span className="font-medium">{label}</span>
              <span className="tabular-nums text-slate-500">
                {points} / {maxPoints}
              </span>
            </div>
            <Meter label={label} value={points} max={maxPoints} />
            <p className="mt-1 text-xs text-slate-500">{categoryScore.reason}</p>
          </li>
        );
      })}
    </ul>
  );
}
