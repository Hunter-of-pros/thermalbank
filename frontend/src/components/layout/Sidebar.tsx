import {
  BarChart3,
  BatteryCharging,
  ChevronLeft,
  ChevronRight,
  Factory,
  Flame,
  GitCompareArrows,
  LayoutDashboard,
  Play,
  Settings,
  Sparkles,
  Thermometer,
  Zap,
} from "lucide-react";
import * as React from "react";
import { NavLink } from "react-router-dom";
import { BrandMark } from "@/components/common/BrandMark";
import { Tooltip } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { isMockMode } from "@/services";

export interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  group: "Command" | "Facilities & Streams" | "Optimization & Physics" | "Conversion & System";
}

export const NAV_ITEMS: NavItem[] = [
  { label: "Overview", to: "/", icon: LayoutDashboard, group: "Command" },
  { label: "Factories", to: "/factories", icon: Factory, group: "Facilities & Streams" },
  { label: "Heat Sources", to: "/heat-sources", icon: Flame, group: "Facilities & Streams" },
  { label: "Heat Demands", to: "/heat-demands", icon: Thermometer, group: "Facilities & Streams" },
  { label: "Heat Allocation", to: "/heat-allocation", icon: GitCompareArrows, group: "Optimization & Physics" },
  { label: "Simulation", to: "/simulation", icon: Play, group: "Optimization & Physics" },
  { label: "AI Insights", to: "/ai-insights", icon: Sparkles, group: "Optimization & Physics" },
  { label: "Analytics", to: "/analytics", icon: BarChart3, group: "Optimization & Physics" },
  { label: "Thermal Storage", to: "/thermal-storage", icon: BatteryCharging, group: "Conversion & System" },
  { label: "ORC Energy", to: "/orc-energy", icon: Zap, group: "Conversion & System" },
  { label: "Settings", to: "/settings", icon: Settings, group: "Conversion & System" },
];

const NAV_GROUPS: NavItem["group"][] = [
  "Command",
  "Facilities & Streams",
  "Optimization & Physics",
  "Conversion & System",
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
}

export function Sidebar({ collapsed, onToggleCollapse, onNavigate }: SidebarProps) {
  return (
    <div className="tb-shell-sidebar flex h-full flex-col border-r border-slate-800/90 text-slate-200 select-none">
      {/* Brand Header */}
      <div
        className={cn(
          "flex h-16 items-center border-b border-slate-800/80 px-3.5",
          collapsed ? "justify-center" : "justify-between",
        )}
      >
        <div className="flex items-center gap-3 overflow-hidden">
          <BrandMark />
          {!collapsed && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="font-display truncate text-[15px] font-semibold tracking-tight text-white">
                  ThermalBank
                </p>
                <span className="rounded bg-teal-500/15 px-1.5 py-0.5 font-mono-tech text-[9px] font-semibold uppercase tracking-wider text-teal-300 ring-1 ring-inset ring-teal-400/25">
                  OS
                </span>
              </div>
              <p className="truncate text-[11px] font-medium tracking-wide text-slate-400">
                Waste-Heat Intelligence
              </p>
            </div>
          )}
        </div>

        {onToggleCollapse && !collapsed && (
          <button
            type="button"
            className="hidden h-7 w-7 items-center justify-center rounded-md border border-slate-800 bg-slate-900/70 text-slate-400 transition-colors hover:border-slate-700 hover:bg-slate-800 hover:text-white lg:inline-flex"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Grouped Domain Navigation */}
      <nav
        className="flex-1 space-y-4 overflow-y-auto px-2.5 py-4"
        aria-label="Primary navigation"
      >
        {NAV_GROUPS.map((groupName) => {
          const items = NAV_ITEMS.filter((item) => item.group === groupName);
          return (
            <div key={groupName} className="space-y-1">
              {!collapsed && (
                <p className="px-2.5 pb-1 font-mono-tech text-[10px] font-medium uppercase tracking-[0.14em] text-slate-500">
                  {groupName}
                </p>
              )}
              {items.map((item) => {
                const Icon = item.icon;
                const link = (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === "/"}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        "group relative flex items-center gap-3 rounded-md px-3 py-2 text-[13px] font-medium transition-all duration-150",
                        collapsed && "justify-center px-2 py-2.5",
                        isActive
                          ? "bg-teal-500/[0.13] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] ring-1 ring-inset ring-teal-400/25"
                          : "text-slate-400 hover:bg-slate-800/65 hover:text-slate-100",
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-gradient-to-b from-cyan-400 to-teal-500 shadow-[0_0_10px_rgba(34,211,238,0.75)]"
                          />
                        )}
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0 transition-transform duration-150 group-hover:scale-105",
                            isActive
                              ? "text-cyan-300"
                              : "text-slate-400 group-hover:text-slate-200",
                          )}
                        />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </>
                    )}
                  </NavLink>
                );

                return collapsed ? (
                  <Tooltip key={item.to} content={item.label}>
                    {link}
                  </Tooltip>
                ) : (
                  link
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Telemetry Mode & Expand Footer */}
      <div className="border-t border-slate-800/80 p-2.5">
        {!collapsed ? (
          <div className="flex items-center justify-between rounded-md border border-slate-800/90 bg-slate-900/80 px-3 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={cn(
                  "h-2 w-2 shrink-0 rounded-full",
                  isMockMode
                    ? "bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.7)]"
                    : "bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.7)]",
                )}
              />
              <div className="min-w-0">
                <p className="truncate font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-slate-200">
                  {isMockMode ? "Mock Engine" : "Live API"}
                </p>
                <p className="truncate text-[10px] text-slate-500">
                  {isMockMode ? "Sample Eco-Park" : "FastAPI v1"}
                </p>
              </div>
            </div>
            <span className="font-mono-tech text-[10px] text-slate-500">v0.1</span>
          </div>
        ) : (
          onToggleCollapse && (
            <div className="hidden lg:flex lg:justify-center">
              <button
                type="button"
                className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-800 bg-slate-900/80 text-slate-400 transition-colors hover:border-slate-700 hover:bg-slate-800 hover:text-white"
                onClick={onToggleCollapse}
                aria-label="Expand sidebar"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )
        )}
      </div>
    </div>
  );
}
