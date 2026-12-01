import type { Evidence } from "@caa/shared";
import type { LucideIcon } from "lucide-react";
import { AlertTriangle, CheckCircle2, HelpCircle, Lightbulb } from "lucide-react";
import { shortUrl } from "../../lib/format.ts";

interface EvidenceGroup {
  title: string;
  icon: LucideIcon;
  iconClass: string;
  note?: string;
  matches: (evidence: Evidence) => boolean;
}

const evidenceGroups: readonly EvidenceGroup[] = [
  {
    title: "Verified facts",
    icon: CheckCircle2,
    iconClass: "text-emerald-600",
    matches: (evidence) => evidence.kind === "fact" && evidence.verified,
  },
  {
    title: "Unverified facts",
    icon: AlertTriangle,
    iconClass: "text-amber-600",
    note: "The quote was not found on the source page, so these do not count toward the score.",
    matches: (evidence) => evidence.kind === "fact" && !evidence.verified,
  },
  {
    title: "Estimates",
    icon: Lightbulb,
    iconClass: "text-indigo-600",
    note: "Reasoned guesses, not facts.",
    matches: (evidence) => evidence.kind === "estimate",
  },
  {
    title: "Unknown",
    icon: HelpCircle,
    iconClass: "text-slate-400",
    matches: (evidence) => evidence.kind === "unknown",
  },
];

interface EvidenceItemProps {
  evidence: Evidence;
}

function EvidenceItem({ evidence }: EvidenceItemProps) {
  return (
    <li className="text-sm">
      <p>{evidence.statement}</p>
      {evidence.quote !== null && (
        <blockquote className="mt-1 border-l-2 border-slate-200 pl-3 text-xs text-slate-500 italic">
          “{evidence.quote}”
        </blockquote>
      )}
      {evidence.sourceUrl !== null && (
        <a
          href={evidence.sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-1 inline-block text-xs text-indigo-600 hover:underline"
        >
          Source: {shortUrl(evidence.sourceUrl)}
        </a>
      )}
    </li>
  );
}

interface EvidenceListProps {
  evidence: Evidence[];
}

export function EvidenceList({ evidence }: EvidenceListProps) {
  if (evidence.length === 0) {
    return <p className="text-sm text-slate-500">No evidence recorded.</p>;
  }

  return (
    <div className="space-y-5">
      {evidenceGroups.map((group) => {
        const items = evidence.filter(group.matches);
        if (items.length === 0) return null;
        const Icon = group.icon;
        return (
          <section key={group.title} aria-label={group.title}>
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Icon aria-hidden="true" className={`size-4 ${group.iconClass}`} />
              {group.title}
            </h3>
            {group.note !== undefined && (
              <p className="mt-0.5 text-xs text-slate-500">{group.note}</p>
            )}
            <ul className="mt-2 space-y-3 pl-6">
              {items.map((item) => (
                <EvidenceItem key={item.id} evidence={item} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
