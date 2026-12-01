import type { RouteObject } from "react-router";
import { DashboardPage } from "../features/dashboard/dashboard-page.tsx";
import { LeadDetailPage } from "../features/leads/lead-detail-page.tsx";
import { LeadsPage } from "../features/leads/leads-page.tsx";
import { NotFoundPage } from "../features/not-found/not-found-page.tsx";
import { ResearchPage } from "../features/research/research-page.tsx";
import { ReviewPage } from "../features/review/review-page.tsx";
import { SettingsPage } from "../features/settings/settings-page.tsx";
import { UsagePage } from "../features/usage/usage-page.tsx";
import { AppLayout } from "../layout/app-layout.tsx";
import { routePaths } from "./route-paths.ts";

export const appRoutes: RouteObject[] = [
  {
    path: routePaths.dashboard,
    element: <AppLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: routePaths.research, element: <ResearchPage /> },
      { path: routePaths.review, element: <ReviewPage /> },
      { path: routePaths.leads, element: <LeadsPage /> },
      { path: routePaths.leadDetail, element: <LeadDetailPage /> },
      { path: routePaths.usage, element: <UsagePage /> },
      { path: routePaths.settings, element: <SettingsPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
