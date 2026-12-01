import type { Contact } from "@caa/shared";
import { Mail, UserRound } from "lucide-react";
import { Badge } from "../../components/badge.tsx";
import { hostnameOf } from "../../lib/format.ts";

const emailSourceLabels = {
  website: "From website",
  hunter: "Found by Hunter",
} as const;

interface ContactListProps {
  contacts: Contact[];
}

export function ContactList({ contacts }: ContactListProps) {
  if (contacts.length === 0) {
    return <p className="text-sm text-slate-500">No decision-maker found yet.</p>;
  }

  return (
    <ul className="space-y-4">
      {contacts.map((contact) => (
        <li key={contact.id} className="flex gap-3 text-sm">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <UserRound aria-hidden="true" className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="font-medium">{contact.name}</p>
            <p className="text-slate-500">{contact.title}</p>
            {contact.email !== null ? (
              <p className="mt-1 flex flex-wrap items-center gap-2">
                <a
                  href={`mailto:${contact.email}`}
                  className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
                >
                  <Mail aria-hidden="true" className="size-3.5" />
                  {contact.email}
                </a>
                {contact.emailSource !== null && (
                  <Badge>{emailSourceLabels[contact.emailSource]}</Badge>
                )}
              </p>
            ) : (
              <p className="mt-1 text-xs text-slate-500">No email found</p>
            )}
            {contact.sourceUrl !== null && (
              <a
                href={contact.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-block text-xs text-slate-500 hover:underline"
              >
                Found on {hostnameOf(contact.sourceUrl)}
              </a>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
