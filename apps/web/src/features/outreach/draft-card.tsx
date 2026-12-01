import type { OutreachDraft } from "@caa/shared";
import { LINKEDIN_NOTE_MAX_CHARS, outreachChannelLabels } from "@caa/shared";
import { Check, Copy, ExternalLink, Send } from "lucide-react";
import { useState } from "react";
import { useMarkDraftSent, useUpdateDraft } from "../../api/hooks/use-outreach.ts";
import { Badge } from "../../components/badge.tsx";
import { Button } from "../../components/button.tsx";
import { inputClasses } from "../../components/form-styles.ts";
import { ErrorState } from "../../components/query-states.tsx";
import { errorMessage } from "../../lib/errors.ts";
import { formatDateTime } from "../../lib/format.ts";
import { gmailComposeUrl, whatsappUrl } from "./send-links.ts";

const linkButtonClasses =
  "inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm ring-1 ring-inset ring-slate-300 hover:bg-slate-50";

export interface SendOptions {
  emails: string[];
  whatsappNumbers: string[];
  linkedinUrl: string | null;
}

interface DraftCardProps {
  companyId: string;
  draft: OutreachDraft;
  sendOptions: SendOptions;
}

function SentDraft({ draft }: { draft: OutreachDraft }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="font-medium">{outreachChannelLabels[draft.channel]}</span>
        <Badge tone="green">
          <Check aria-hidden="true" className="size-3" />
          Sent {draft.sentAt === null ? "" : formatDateTime(draft.sentAt)}
        </Badge>
      </div>
      {draft.subject !== null && <p className="mb-1 font-medium">{draft.subject}</p>}
      <p className="whitespace-pre-wrap text-slate-700">{draft.body}</p>
    </div>
  );
}

export function DraftCard({ companyId, draft, sendOptions }: DraftCardProps) {
  const [subject, setSubject] = useState(draft.subject ?? "");
  const [body, setBody] = useState(draft.body);
  const [recipient, setRecipient] = useState(sendOptions.emails[0] ?? "");
  const [whatsappNumber, setWhatsappNumber] = useState(sendOptions.whatsappNumbers[0] ?? "");
  const [copied, setCopied] = useState(false);
  const updateDraft = useUpdateDraft(companyId);
  const markSent = useMarkDraftSent(companyId);

  if (draft.status === "sent") return <SentDraft draft={draft} />;

  const isEmail = draft.channel === "email";
  const isChanged = body !== draft.body || (isEmail && subject !== (draft.subject ?? ""));
  const fieldId = `draft-${draft.id}`;
  const update = { subject: isEmail ? subject : null, body };

  const copy = async () => {
    await navigator.clipboard.writeText(isEmail ? `${subject}\n\n${body}` : body);
    setCopied(true);
  };

  const markAsSent = async () => {
    if (isChanged) await updateDraft.mutateAsync({ draftId: draft.id, update });
    markSent.mutate(draft.id);
  };

  return (
    <div className="rounded-lg border border-slate-200 p-4 text-sm">
      <p className="mb-3 font-medium">{outreachChannelLabels[draft.channel]}</p>
      {isEmail && (
        <>
          <label htmlFor={`${fieldId}-subject`} className="mb-1 block text-xs text-slate-500">
            Subject
          </label>
          <input
            id={`${fieldId}-subject`}
            className={`${inputClasses} mb-3`}
            value={subject}
            onChange={(event) => {
              setSubject(event.target.value);
            }}
          />
        </>
      )}
      <label htmlFor={`${fieldId}-body`} className="mb-1 block text-xs text-slate-500">
        Message
      </label>
      <textarea
        id={`${fieldId}-body`}
        className={inputClasses}
        rows={isEmail ? 9 : 4}
        value={body}
        onChange={(event) => {
          setBody(event.target.value);
        }}
      />
      {draft.channel === "linkedin" && (
        <p className="mt-1 text-xs text-slate-500">
          {body.length} / {LINKEDIN_NOTE_MAX_CHARS} characters
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {isEmail && sendOptions.emails.length > 1 && (
          <select
            aria-label="Send to"
            className={`${inputClasses} w-auto`}
            value={recipient}
            onChange={(event) => {
              setRecipient(event.target.value);
            }}
          >
            {sendOptions.emails.map((email) => (
              <option key={email}>{email}</option>
            ))}
          </select>
        )}
        {isEmail && (
          <a
            className={linkButtonClasses}
            href={gmailComposeUrl({ to: recipient, subject, body })}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink aria-hidden="true" className="size-4" />
            {recipient === "" ? "Open in Gmail" : `Open in Gmail to ${recipient}`}
          </a>
        )}
        {draft.channel === "whatsapp" && sendOptions.whatsappNumbers.length > 1 && (
          <select
            aria-label="WhatsApp number"
            className={`${inputClasses} w-auto`}
            value={whatsappNumber}
            onChange={(event) => {
              setWhatsappNumber(event.target.value);
            }}
          >
            {sendOptions.whatsappNumbers.map((number) => (
              <option key={number}>{number}</option>
            ))}
          </select>
        )}
        {draft.channel === "whatsapp" && whatsappNumber !== "" && (
          <a
            className={linkButtonClasses}
            href={whatsappUrl(whatsappNumber, body)}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink aria-hidden="true" className="size-4" />
            Open WhatsApp
          </a>
        )}
        {draft.channel === "linkedin" && sendOptions.linkedinUrl !== null && (
          <a
            className={linkButtonClasses}
            href={sendOptions.linkedinUrl}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink aria-hidden="true" className="size-4" />
            Open LinkedIn page
          </a>
        )}
        <Button variant="secondary" onClick={() => void copy()}>
          <Copy aria-hidden="true" className="size-4" />
          {copied ? "Copied" : "Copy"}
        </Button>
        {isChanged && (
          <Button
            variant="secondary"
            disabled={updateDraft.isPending}
            onClick={() => {
              updateDraft.mutate({ draftId: draft.id, update });
            }}
          >
            Save changes
          </Button>
        )}
        <Button disabled={markSent.isPending} onClick={() => void markAsSent()}>
          <Send aria-hidden="true" className="size-4" />
          Mark as sent
        </Button>
      </div>
      {updateDraft.isError && <ErrorState message={errorMessage(updateDraft.error)} />}
      {markSent.isError && <ErrorState message={errorMessage(markSent.error)} />}
    </div>
  );
}
