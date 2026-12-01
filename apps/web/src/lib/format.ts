const dateTimeFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatDateTime(isoDate: string): string {
  return dateTimeFormat.format(new Date(isoDate));
}

export function formatLakh(value: number): string {
  return `₹${String(value)} lakh`;
}

export function formatPercent(ratio: number): string {
  return `${String(Math.round(ratio * 100))}%`;
}

export function hostnameOf(url: string): string {
  return new URL(url).hostname;
}

export function shortUrl(url: string): string {
  const { hostname, pathname } = new URL(url);
  return pathname === "/" ? hostname : `${hostname}${pathname}`;
}
