import type { Company } from "@caa/shared";
import { totalScore } from "@caa/shared";
import { Building2, ExternalLink, MapPin, Users } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "../../components/badge.tsx";
import { Card } from "../../components/card.tsx";
import { PriorityBadge } from "../../components/priority-badge.tsx";
import { hostnameOf } from "../../lib/format.ts";
import { ChannelList } from "./channel-list.tsx";
import { ContactList } from "./contact-list.tsx";
import { EvidenceList } from "./evidence-list.tsx";
import { ScoreBreakdown } from "./score-breakdown.tsx";

interface CompanyDetailProps {
  company: Company;
  actions?: ReactNode;
}

export function CompanyDetail({ company, actions }: CompanyDetailProps) {
  return (
    <article aria-label={company.name} className="space-y-6">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold">{company.name}</h2>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
              <a
                href={company.website}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
              >
                <ExternalLink aria-hidden="true" className="size-3.5" />
                {hostnameOf(company.website)}
              </a>
              <span className="inline-flex items-center gap-1">
                <MapPin aria-hidden="true" className="size-3.5" />
                {company.location}
              </span>
              <span className="inline-flex items-center gap-1">
                <Building2 aria-hidden="true" className="size-3.5" />
                {company.industry}
              </span>
              {company.sizeLabel !== null && (
                <span className="inline-flex items-center gap-1">
                  <Users aria-hidden="true" className="size-3.5" />
                  {company.sizeLabel}
                </span>
              )}
            </div>
          </div>
          <PriorityBadge total={totalScore(company.score)} />
        </div>

        <p className="mt-4 text-sm">{company.summary}</p>
        <div className="mt-3 rounded-lg bg-indigo-50/60 px-3 py-2 text-sm">
          <span className="mr-2 font-medium">Likely need</span>
          <Badge tone="indigo">Estimate</Badge>
          <p className="mt-1 text-slate-700">{company.likelyNeed}</p>
        </div>

        {actions !== undefined && <div className="mt-5 flex flex-wrap gap-3">{actions}</div>}
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Score breakdown">
          <ScoreBreakdown score={company.score} />
        </Card>
        <div className="space-y-6">
          <Card title="Decision-makers">
            <ContactList contacts={company.contacts} />
          </Card>
          <Card title="How to reach them">
            <ChannelList channels={company.channels} />
          </Card>
          <Card title="Evidence">
            <EvidenceList evidence={company.evidence} />
          </Card>
        </div>
      </div>
    </article>
  );
}
