import { useState, type ReactNode } from "react";
import type { HealthResponse } from "../types";

export type NavPage =
  | "overview"
  | "facilities"
  | "register-source"
  | "register-demand"
  | "matching"
  | "recovery"
  | "impact";

interface NavItem {
  id: NavPage;
  label: string;
  badge?: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: "overview", label: "Overview Dashboard" },
  { id: "facilities", label: "Facilities & Streams" },
  { id: "register-source", label: "Register Heat Source" },
  { id: "register-demand", label: "Register Heat Demand" },
  { id: "matching", label: "Heat Matching" },
  { id: "recovery", label: "Recovery Tech" },
  { id: "impact", label: "Environmental Impact" },
];

interface DashboardLayoutProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  health: HealthResponse | null;
  onRefresh: () => void;
  isLoading: boolean;
  children: ReactNode;
}

export function DashboardLayout({
  activePage,
  onNavigate,
  health,
  onRefresh,
  isLoading,
  children,
}: DashboardLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const dbConnected = health?.database === "connected";

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <header className="lg:hidden flex items-center justify-between px-4 py-3 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-emerald-400" />
          <span className="font-semibold tracking-tight text-slate-100">ThermalBank</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="px-3 py-1.5 rounded-md bg-slate-800 text-slate-200 text-sm hover:bg-slate-700"
        >
          {mobileOpen ? "Close" : "Menu"}
        </button>
      </header>

      {/* Sidebar */}
      <aside
        className={`${
          mobileOpen ? "block" : "hidden"
        } lg:block w-full lg:w-64 shrink-0 bg-slate-900 border-r border-slate-800 flex flex-col justify-between`}
      >
        <div>
          <div className="hidden lg:flex items-center gap-2.5 px-6 py-5 border-b border-slate-800">
            <span className="h-3 w-3 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]" />
            <div>
              <h1 className="font-bold text-base tracking-tight text-white">ThermalBank</h1>
              <p className="text-xs text-slate-400">Industrial Heat Intelligence</p>
            </div>
          </div>

          <nav className="p-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const active = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onNavigate(item.id);
                    setMobileOpen(false);
                  }}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                      : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-3 text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Backend API</span>
              <span className={health ? "text-emerald-400 font-medium" : "text-amber-400 font-medium"}>
                {health ? health.status : "unreachable"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Database</span>
              <span className={dbConnected ? "text-emerald-400 font-medium" : "text-rose-400 font-medium"}>
                {health?.database ?? "disconnected"}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs font-medium text-slate-200 transition-colors"
          >
            {isLoading ? "Syncing..." : "Refresh API Data"}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 overflow-y-auto">
        <div className="max-w-7xl mx-auto">{children}</div>
      </main>
    </div>
  );
}
