import { Menu, X } from "lucide-react";
import { useState } from "react";
import { Outlet } from "react-router";
import { useApiClient } from "../api/use-api-client.ts";
import { DemoBanner } from "../components/demo-banner.tsx";
import { Brand } from "./brand.tsx";
import { SidebarNav } from "./sidebar-nav.tsx";

export function AppLayout() {
  const { isDemo } = useApiClient();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const closeMenu = () => {
    setIsMenuOpen(false);
  };
  const toggleMenu = () => {
    setIsMenuOpen((open) => !open);
  };

  return (
    <div className="min-h-screen lg:flex">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white px-4 py-6 lg:block">
        <div className="mb-8 px-2">
          <Brand />
        </div>
        <SidebarNav onNavigate={closeMenu} />
      </aside>

      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <Brand />
        <button
          type="button"
          onClick={toggleMenu}
          aria-label={isMenuOpen ? "Close menu" : "Open menu"}
          aria-expanded={isMenuOpen}
          aria-controls="mobile-menu"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
        >
          {isMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </header>

      {isMenuOpen && (
        <div id="mobile-menu" className="border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <SidebarNav onNavigate={closeMenu} />
        </div>
      )}

      <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-6xl">
          {isDemo && <DemoBanner />}
          <Outlet />
        </div>
      </main>
    </div>
  );
}
