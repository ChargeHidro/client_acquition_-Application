import type { ChannelKind, CompanyChannel } from "@caa/shared";
import type { LucideIcon } from "lucide-react";
import { Globe, Link2, Mail, MessageCircle, Phone } from "lucide-react";
import { shortUrl } from "../../lib/format.ts";
import { formatPhone } from "../outreach/send-links.ts";

const channelIcons: Record<ChannelKind, LucideIcon> = {
  email: Mail,
  phone: Phone,
  whatsapp: MessageCircle,
  linkedin: Link2,
  "contact-page": Globe,
};

const channelLabels: Record<ChannelKind, string> = {
  email: "Email",
  phone: "Phone",
  whatsapp: "WhatsApp",
  linkedin: "LinkedIn page",
  "contact-page": "Contact page",
};

function hrefFor(channel: CompanyChannel): string {
  if (channel.kind === "email") return `mailto:${channel.value}`;
  if (channel.kind === "phone") return `tel:${channel.value}`;
  return channel.value;
}

function displayValue(channel: CompanyChannel): string {
  if (channel.kind === "phone") return formatPhone(channel.value);
  if (channel.kind === "email") return channel.value;
  return shortUrl(channel.value);
}

interface ChannelListProps {
  channels: CompanyChannel[];
}

export function ChannelList({ channels }: ChannelListProps) {
  if (channels.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        The website does not publish an email, phone number or contact page.
      </p>
    );
  }

  return (
    <ul className="space-y-2 text-sm">
      {channels.map((channel) => {
        const Icon = channelIcons[channel.kind];
        const isWebLink = channel.kind !== "email" && channel.kind !== "phone";
        return (
          <li key={channel.id} className="flex items-start gap-2">
            <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-slate-400" />
            <div className="min-w-0">
              <span className="mr-2 text-xs text-slate-500">{channelLabels[channel.kind]}</span>
              <a
                href={hrefFor(channel)}
                {...(isWebLink && { target: "_blank", rel: "noreferrer" })}
                className="break-all text-indigo-600 hover:underline"
              >
                {displayValue(channel)}
              </a>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
