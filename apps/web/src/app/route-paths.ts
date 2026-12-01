export const routePaths = {
  dashboard: "/",
  research: "/research",
  review: "/review",
  leads: "/leads",
  leadDetail: "/leads/:companyId",
  usage: "/usage",
  settings: "/settings",
} as const;

export const reviewSelectionParam = "company";

export function leadDetailPath(companyId: string): string {
  return `/leads/${encodeURIComponent(companyId)}`;
}

export function reviewCompanyPath(companyId: string): string {
  return `${routePaths.review}?${new URLSearchParams({ [reviewSelectionParam]: companyId }).toString()}`;
}
