import type { LeadActivity } from "@caa/shared";
import type { LucideIcon } from "lucide-react";
import { ArrowRightLeft, NotebookPen, Send, Sparkles } from "lucide-react";
import type { SubmitEvent } from "react";
import { useState } from "react";
import { useAddNote, useOutreach } from "../../api/hooks/use-outreach.ts";
import { Button } from "../../components/button.tsx";
import { Card } from "../../components/card.tsx";
import { inputClasses } from "../../components/form-styles.ts";
import { ErrorState } from "../../components/query-states.tsx";
import { errorMessage } from "../../lib/errors.ts";
import { formatDateTime } from "../../lib/format.ts";

const activityIcons: Record<LeadActivity["kind"], LucideIcon> = {
  note: NotebookPen,
  "stage-changed": ArrowRightLeft,
  "message-sent": Send,
  "drafts-created": Sparkles,
};

export function ActivityCard({ companyId }: { companyId: string }) {
  const outreach = useOutreach(companyId);
  const addNote = useAddNote(companyId);
  const [note, setNote] = useState("");

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    addNote.mutate(note, {
      onSuccess: () => {
        setNote("");
      },
    });
  };

  const activities = outreach.data?.activities ?? [];

  return (
    <Card title="Notes and history">
      <form onSubmit={submit} className="space-y-2">
        <label htmlFor="lead-note" className="sr-only">
          Note
        </label>
        <textarea
          id="lead-note"
          className={inputClasses}
          rows={2}
          placeholder="Called the office, the MD is back on Monday…"
          value={note}
          onChange={(event) => {
            setNote(event.target.value);
          }}
        />
        <Button
          type="submit"
          variant="secondary"
          disabled={addNote.isPending || note.trim() === ""}
        >
          Add note
        </Button>
      </form>
      {addNote.isError && <ErrorState message={errorMessage(addNote.error)} />}

      {activities.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">Nothing has happened with this lead yet.</p>
      ) : (
        <ol className="mt-4 space-y-3">
          {activities.map((activity) => {
            const Icon = activityIcons[activity.kind];
            return (
              <li key={activity.id} className="flex gap-3 text-sm">
                <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-slate-400" />
                <div className="min-w-0">
                  <p className="whitespace-pre-wrap">{activity.body}</p>
                  <p className="text-xs text-slate-500">{formatDateTime(activity.createdAt)}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
