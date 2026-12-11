import {
  Activity,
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
import { NavLink } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItem[] = [
  { label: "Overview", to: "/", icon: LayoutDashboard },
  { label: "Factories", to: "/factories", icon: Factory },
  { label: "Heat Sources", to: "/heat-sources", icon: Flame },
  { label: "Heat Demands", to: "/heat-demands", icon: Thermometer },
  { label: "Heat Allocation", to: "/heat-allocation", icon: GitCompareArrows },
  { label: "Simulation", to: "/simulation", icon: Play },
  { label: "Thermal Storage", to: "/thermal-storage", icon: BatteryCharging },
  { label: "ORC Energy", to: "/orc-energy", icon: Zap },
  { label: "AI Insights", to: "/ai-insights", icon: Sparkles },
  { label: "Analytics", to: "/analytics", icon: BarChart3 },
  { label: "Settings", to: "/settings", icon: Settings },
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
}

export function Sidebar({ collapsed, onToggleCollapse, onNavigate }: SidebarProps) {
  return (
    <div className="flex h-full flex-col border-r bg-white">
      <div
        className={cn(
          "flex h-14 items-center border-b px-4",
          collapsed ? "justify-center" : "justify-between",
        )}
      >
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-white shadow-sm">
            <Activity className="h-4 w-4" />
          </div>
          {!collapsed && (
            <div className="truncate">
              <p className="text-sm font-semibold tracking-tight text-slate-900">ThermalBank</p>
              <p className="text-[11px] text-emerald-700">Waste-Heat Intelligence</p>
            </div>
          )}
        </div>
        {onToggleCollapse && !collapsed && (
          <Button
            variant="ghost"
            size="icon"
            className="hidden h-7 w-7 text-slate-500 lg:inline-flex"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-2.5" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const link = (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  collapsed && "justify-center px-2",
                  isActive
                    ? "bg-teal-50 text-teal-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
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
      </nav>

      {onToggleCollapse && collapsed && (
        <div className="hidden border-t p-2 lg:flex lg:justify-center">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-slate-500"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
