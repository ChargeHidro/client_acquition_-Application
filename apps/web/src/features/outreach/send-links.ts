import type { CompanyChannel } from "@caa/shared";

const GMAIL_COMPOSE_URL = "https://mail.google.com/mail/";
const WHATSAPP_URL = "https://wa.me/";
const INDIAN_MOBILE = /^\+?91([6-9]\d{9})$/;
const WHATSAPP_NUMBER_PATH = /^\/\+?(\d{10,15})/;

interface EmailMessage {
  to: string;
  subject: string;
  body: string;
}

export function gmailComposeUrl({ to, subject, body }: EmailMessage): string {
  const params = new URLSearchParams({ view: "cm", fs: "1", to, su: subject, body });
  return `${GMAIL_COMPOSE_URL}?${params.toString()}`;
}

function whatsappNumberFromLink(link: string): string | null {
  if (!URL.canParse(link)) return null;
  const url = new URL(link);
  const fromQuery = url.searchParams.get("phone");
  if (fromQuery !== null && /^\d{10,15}$/.test(fromQuery)) return fromQuery;
  return WHATSAPP_NUMBER_PATH.exec(url.pathname)?.[1] ?? null;
}

export function whatsappNumbers(channels: CompanyChannel[]): string[] {
  const numbers = channels.flatMap((channel) => {
    if (channel.kind === "whatsapp") return [whatsappNumberFromLink(channel.value)];
    if (channel.kind !== "phone") return [];
    const mobile = INDIAN_MOBILE.exec(channel.value.replace(/[\s-]/g, ""));
    return mobile?.[1] === undefined ? [] : [`91${mobile[1]}`];
  });
  return [...new Set(numbers.filter((number): number is string => number !== null))];
}

export function whatsappUrl(number: string, text: string): string {
  return `${WHATSAPP_URL}${number}?${new URLSearchParams({ text }).toString()}`;
}

export function formatPhone(value: string): string {
  const mobile = INDIAN_MOBILE.exec(value);
  if (mobile?.[1] === undefined) return value;
  return `+91 ${mobile[1].slice(0, 5)} ${mobile[1].slice(5)}`;
}

export function emailAddresses(channels: CompanyChannel[], contactEmails: string[]): string[] {
  const fromChannels = channels
    .filter((channel) => channel.kind === "email")
    .map((channel) => channel.value);
  return [...new Set([...contactEmails, ...fromChannels])];
}
