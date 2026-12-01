import { NavLink } from "react-router";
import { routePaths } from "../app/route-paths.ts";
import { navigationItems } from "./navigation-items.ts";

interface SidebarNavProps {
  onNavigate: () => void;
}

const baseLinkClass =
  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors";
const activeLinkClass = "bg-indigo-50 text-indigo-700";
const inactiveLinkClass = "text-slate-600 hover:bg-slate-100 hover:text-slate-900";

export function SidebarNav({ onNavigate }: SidebarNavProps) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {navigationItems.map(({ label, path, icon: Icon }) => (
        <NavLink
          key={path}
          to={path}
          end={path === routePaths.dashboard}
          onClick={onNavigate}
          className={({ isActive }) =>
            `${baseLinkClass} ${isActive ? activeLinkClass : inactiveLinkClass}`
          }
        >
          <Icon aria-hidden="true" className="size-4" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
