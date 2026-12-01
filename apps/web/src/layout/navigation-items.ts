import type { LucideIcon } from "lucide-react";
import { ClipboardCheck, Gauge, LayoutDashboard, Search, Settings, Users } from "lucide-react";
import { routePaths } from "../app/route-paths.ts";

export interface NavigationItem {
  label: string;
  path: string;
  icon: LucideIcon;
}

export const navigationItems: readonly NavigationItem[] = [
  { label: "Dashboard", path: routePaths.dashboard, icon: LayoutDashboard },
  { label: "Research", path: routePaths.research, icon: Search },
  { label: "Review", path: routePaths.review, icon: ClipboardCheck },
  { label: "Leads", path: routePaths.leads, icon: Users },
  { label: "Usage", path: routePaths.usage, icon: Gauge },
  { label: "Settings", path: routePaths.settings, icon: Settings },
];
