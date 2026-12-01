import type { Company } from "@caa/shared";
import { totalScore } from "@caa/shared";
import { PriorityBadge } from "../../components/priority-badge.tsx";

interface ReviewQueueProps {
  companies: Company[];
  selectedId: string;
  onSelect: (companyId: string) => void;
}

export function ReviewQueue({ companies, selectedId, onSelect }: ReviewQueueProps) {
  return (
    <ul aria-label="Companies awaiting review" className="space-y-2">
      {companies.map((company) => {
        const isSelected = company.id === selectedId;
        return (
          <li key={company.id}>
            <button
              type="button"
              aria-current={isSelected}
              onClick={() => {
                onSelect(company.id);
              }}
              className={`w-full rounded-xl border px-4 py-3 text-left transition-colors ${
                isSelected
                  ? "border-indigo-300 bg-indigo-50"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <span className="flex items-start justify-between gap-2">
                <span className="text-sm font-semibold">{company.name}</span>
                <PriorityBadge total={totalScore(company.score)} />
              </span>
              <span className="mt-1 block text-xs text-slate-500">{company.location}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
