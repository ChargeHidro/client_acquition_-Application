import type { Company } from "@caa/shared";
import { pipelineStageLabels, totalScore } from "@caa/shared";
import { Link } from "react-router";
import { leadDetailPath } from "../../app/route-paths.ts";
import { Badge } from "../../components/badge.tsx";
import { PriorityBadge } from "../../components/priority-badge.tsx";
import { formatDateTime } from "../../lib/format.ts";

interface LeadsTableProps {
  companies: Company[];
}

const headerCellClass = "px-4 py-3 text-left text-xs font-semibold text-slate-500";
const cellClass = "px-4 py-3 align-top";

export function LeadsTable({ companies }: LeadsTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50">
          <tr>
            <th scope="col" className={headerCellClass}>
              Company
            </th>
            <th scope="col" className={headerCellClass}>
              Location
            </th>
            <th scope="col" className={headerCellClass}>
              Score
            </th>
            <th scope="col" className={headerCellClass}>
              Decision-maker
            </th>
            <th scope="col" className={headerCellClass}>
              Stage
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {companies.map((company) => {
            const [primaryContact] = company.contacts;
            return (
              <tr key={company.id} className="hover:bg-slate-50">
                <td className={cellClass}>
                  <Link
                    to={leadDetailPath(company.id)}
                    className="font-medium text-indigo-600 hover:underline"
                  >
                    {company.name}
                  </Link>
                  <p className="text-xs text-slate-500">{company.industry}</p>
                </td>
                <td className={`${cellClass} text-slate-600`}>{company.location}</td>
                <td className={cellClass}>
                  <PriorityBadge total={totalScore(company.score)} />
                </td>
                <td className={cellClass}>
                  {primaryContact ? (
                    <>
                      <p>{primaryContact.name}</p>
                      <p className="text-xs text-slate-500">{primaryContact.title}</p>
                    </>
                  ) : (
                    <span className="text-slate-400">Not found</span>
                  )}
                </td>
                <td className={cellClass}>
                  <Badge>{pipelineStageLabels[company.pipelineStage]}</Badge>
                  {company.nextFollowUpAt !== null && (
                    <p className="mt-1 text-xs text-slate-500">
                      Follow up {formatDateTime(company.nextFollowUpAt)}
                    </p>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
