import type { ResearchRunStatus } from "@caa/shared";
import type { BadgeTone } from "../../components/badge-tones.ts";
import { Badge } from "../../components/badge.tsx";

const statusTones: Record<ResearchRunStatus, BadgeTone> = {
  queued: "neutral",
  running: "indigo",
  completed: "green",
  failed: "red",
};

const statusLabels: Record<ResearchRunStatus, string> = {
  queued: "Queued",
  running: "Running",
  completed: "Completed",
  failed: "Failed",
};

interface RunStatusBadgeProps {
  status: ResearchRunStatus;
}

export function RunStatusBadge({ status }: RunStatusBadgeProps) {
  return <Badge tone={statusTones[status]}>{statusLabels[status]}</Badge>;
}
