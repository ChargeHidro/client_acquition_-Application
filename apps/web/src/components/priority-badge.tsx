import type { Priority } from "@caa/shared";
import { classifyPriority, priorityLabels } from "@caa/shared";
import type { BadgeTone } from "./badge-tones.ts";
import { Badge } from "./badge.tsx";

const priorityTones: Record<Priority, BadgeTone> = {
  high: "green",
  medium: "amber",
  low: "neutral",
};

interface PriorityBadgeProps {
  total: number;
}

export function PriorityBadge({ total }: PriorityBadgeProps) {
  const priority = classifyPriority(total);
  return (
    <Badge tone={priorityTones[priority]}>
      {total} · {priorityLabels[priority]}
    </Badge>
  );
}
