import type { Company, OutreachDraft, PipelineStage } from "@caa/shared";
import {
  FIRST_MESSAGE_STEP,
  LAST_FOLLOW_UP_STEP,
  pipelineStageLabels,
  pipelineStageSchema,
  pipelineStages,
  stepLabel,
} from "@caa/shared";
import { CalendarClock, Loader2, Sparkles } from "lucide-react";
import {
  useOutreach,
  useRequestDrafts,
  useSetPipelineStage,
} from "../../api/hooks/use-outreach.ts";
import { Badge } from "../../components/badge.tsx";
import { Button } from "../../components/button.tsx";
import { Card } from "../../components/card.tsx";
import { inputClasses } from "../../components/form-styles.ts";
import { ErrorState, LoadingState } from "../../components/query-states.tsx";
import { errorMessage } from "../../lib/errors.ts";
import { formatDateTime } from "../../lib/format.ts";
import type { SendOptions } from "./draft-card.tsx";
import { DraftCard } from "./draft-card.tsx";
import { emailAddresses, whatsappNumbers } from "./send-links.ts";

function nextStep(drafts: OutreachDraft[]): number {
  const sentSteps = drafts.filter((draft) => draft.status === "sent").map((draft) => draft.step);
  return sentSteps.length === 0 ? FIRST_MESSAGE_STEP : Math.max(...sentSteps) + 1;
}

function draftsByStep(drafts: OutreachDraft[]): [number, OutreachDraft[]][] {
  const groups = new Map<number, OutreachDraft[]>();
  for (const draft of drafts) groups.set(draft.step, [...(groups.get(draft.step) ?? []), draft]);
  return [...groups.entries()].sort(([first], [second]) => second - first);
}

function sendOptionsFor(company: Company): SendOptions {
  const contactEmails = company.contacts.flatMap((contact) =>
    contact.email === null ? [] : [contact.email],
  );
  return {
    emails: emailAddresses(company.channels, contactEmails),
    whatsappNumbers: whatsappNumbers(company.channels),
    linkedinUrl: company.channels.find((channel) => channel.kind === "linkedin")?.value ?? null,
  };
}

function FollowUpNote({ nextFollowUpAt }: { nextFollowUpAt: string | null }) {
  if (nextFollowUpAt === null) return null;
  const isDue = new Date(nextFollowUpAt) <= new Date();
  return (
    <Badge tone={isDue ? "amber" : "neutral"}>
      <CalendarClock aria-hidden="true" className="size-3" />
      {isDue ? "Follow-up due" : `Follow up ${formatDateTime(nextFollowUpAt)}`}
    </Badge>
  );
}

function StageSelect({ company }: { company: Company }) {
  const setStage = useSetPipelineStage(company.id);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label htmlFor="pipeline-stage" className="text-sm text-slate-500">
        Stage
      </label>
      <select
        id="pipeline-stage"
        className={`${inputClasses} w-auto`}
        value={company.pipelineStage}
        disabled={setStage.isPending}
        onChange={(event) => {
          setStage.mutate(pipelineStageSchema.parse(event.target.value));
        }}
      >
        {pipelineStages.map((stage: PipelineStage) => (
          <option key={stage} value={stage}>
            {pipelineStageLabels[stage]}
          </option>
        ))}
      </select>
      <FollowUpNote nextFollowUpAt={company.nextFollowUpAt} />
      {setStage.isError && <ErrorState message={errorMessage(setStage.error)} />}
    </div>
  );
}

export function OutreachCard({ company }: { company: Company }) {
  const outreach = useOutreach(company.id);
  const requestDrafts = useRequestDrafts(company.id);

  if (outreach.isPending) return <LoadingState label="Loading outreach…" />;
  if (outreach.isError) return <ErrorState message={errorMessage(outreach.error)} />;

  const { drafts, draftStatus, draftError } = outreach.data;
  const step = nextStep(drafts);
  const hasOpenDrafts = drafts.some((draft) => draft.step === step && draft.status === "draft");
  const isDrafting = draftStatus === "drafting" || requestDrafts.isPending;
  const sendOptions = sendOptionsFor(company);

  return (
    <Card title="Outreach" action={<StageSelect company={company} />}>
      <div className="flex flex-wrap items-center gap-3">
        {step <= LAST_FOLLOW_UP_STEP ? (
          <Button
            disabled={isDrafting}
            onClick={() => {
              requestDrafts.mutate(step);
            }}
          >
            {isDrafting ? (
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <Sparkles aria-hidden="true" className="size-4" />
            )}
            {isDrafting
              ? "Writing messages…"
              : `${hasOpenDrafts ? "Rewrite" : "Draft"} ${stepLabel(step).toLowerCase()}`}
          </Button>
        ) : (
          <p className="text-sm text-slate-500">All follow-ups have been sent.</p>
        )}
        <p className="text-xs text-slate-500">
          Messages use only verified facts and your profile. Nothing is sent until you send it.
        </p>
      </div>
      {draftStatus === "failed" && draftError !== null && <ErrorState message={draftError} />}
      {requestDrafts.isError && <ErrorState message={errorMessage(requestDrafts.error)} />}

      <div className="mt-5 space-y-6">
        {draftsByStep(drafts).map(([draftStep, stepDrafts]) => (
          <section key={draftStep} aria-label={stepLabel(draftStep)}>
            <h3 className="mb-2 text-sm font-semibold">{stepLabel(draftStep)}</h3>
            <div className="space-y-3">
              {stepDrafts.map((draft) => (
                <DraftCard
                  key={draft.id}
                  companyId={company.id}
                  draft={draft}
                  sendOptions={sendOptions}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </Card>
  );
}
