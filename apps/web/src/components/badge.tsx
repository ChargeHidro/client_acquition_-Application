import type { ReactNode } from "react";
import type { BadgeTone } from "./badge-tones.ts";
import { badgeToneClasses } from "./badge-tones.ts";

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
}

export function Badge({ tone = "neutral", children }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${badgeToneClasses[tone]}`}
    >
      {children}
    </span>
  );
}
