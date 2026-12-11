import {
  Activity,
  ArrowRight,
  Bell,
  ChevronRight,
  Menu,
  Play,
  Plus,
  Settings,
  User,
} from "lucide-react";
import * as React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { NAV_ITEMS } from "@/components/layout/Sidebar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/primitives";
import { frontendConfig } from "@/lib/env";
import { cn } from "@/lib/utils";
import { isMockMode } from "@/services";

interface HeaderProps {
  title: string;
  onOpenMobileNav: () => void;
  dark?: boolean;
}

interface BreadcrumbSegment {
  label: string;
  to?: string;
}

function buildBreadcrumbs(pathname: string): BreadcrumbSegment[] {
  if (pathname === "/") {
    return [{ label: "ThermalBank" }, { label: "Command Centre" }];
  }
  const parts = pathname.split("/").filter(Boolean);
  const rootPath = `/${parts[0]}`;
  const navMatch = NAV_ITEMS.find((item) => item.to === rootPath);
  const crumbs: BreadcrumbSegment[] = [{ label: "ThermalBank", to: "/" }];

  if (navMatch) {
    crumbs.push({
      label: navMatch.label,
      to: parts.length > 1 ? navMatch.to : undefined,
    });
  }

  if (parts[1] === "new") {
    crumbs.push({ label: "New Record" });
  } else if (parts[1] && parts[2] === "edit") {
    crumbs.push({ label: "Detail", to: `${rootPath}/${parts[1]}` });
    crumbs.push({ label: "Edit" });
  } else if (parts[1]) {
    crumbs.push({ label: `Record ${parts[1].slice(0, 8)}` });
  }

  return crumbs;
}

function getContextAction(pathname: string): {
  label: string;
  to: string;
  icon: "plus" | "play";
} | null {
  if (pathname === "/" || pathname === "/analytics" || pathname === "/heat-allocation") {
    return { label: "Run Simulation", to: "/simulation", icon: "play" };
  }
  if (pathname === "/factories") {
    return { label: "New Factory", to: "/factories/new", icon: "plus" };
  }
  if (pathname === "/heat-sources") {
    return { label: "New Source", to: "/heat-sources/new", icon: "plus" };
  }
  if (pathname === "/heat-demands") {
    return { label: "New Demand", to: "/heat-demands/new", icon: "plus" };
  }
  return null;
}

const RESOLVED_BASE_URL = frontendConfig.resolvedDisplayUrl;

export function Header({ title, onOpenMobileNav, dark = false }: HeaderProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [statusOpen, setStatusOpen] = React.useState(false);

  const breadcrumbs = React.useMemo(() => buildBreadcrumbs(pathname), [pathname]);
  const contextAction = React.useMemo(() => getContextAction(pathname), [pathname]);

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-30 flex h-16 items-center justify-between border-b px-4 backdrop-blur-md sm:px-6",
          dark
            ? "border-slate-800/90 bg-slate-950/85 text-slate-100"
            : "border-slate-200/90 bg-white/90 text-slate-950",
        )}
      >
        <div className="flex min-w-0 items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            className={cn("lg:hidden", dark && "text-slate-200 hover:bg-slate-800 hover:text-white")}
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </Button>

          <div className="min-w-0">
            {/* Breadcrumb Trail */}
            <nav
              aria-label="Breadcrumb"
              className={cn(
                "hidden items-center gap-1 text-[11px] font-medium sm:flex",
                dark ? "text-slate-400" : "text-slate-500",
              )}
            >
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={`${crumb.label}-${idx}`}>
                  {idx > 0 && <ChevronRight className="h-3 w-3 text-slate-500" />}
                  {crumb.to ? (
                    <Link
                      to={crumb.to}
                      className={cn(
                        "transition-colors",
                        dark ? "hover:text-cyan-300" : "hover:text-teal-700",
                      )}
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span
                      className={cn(
                        "font-mono-tech",
                        dark ? "text-teal-300" : "text-slate-700",
                      )}
                    >
                      {crumb.label}
                    </span>
                  )}
                </React.Fragment>
              ))}
            </nav>

            <h1
              className={cn(
                "font-display truncate text-base font-semibold tracking-tight sm:text-lg",
                dark ? "text-white" : "text-slate-950",
              )}
            >
              {title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          {contextAction && (
            <Button
              size="sm"
              className="hidden md:inline-flex"
              onClick={() => navigate(contextAction.to)}
            >
              {contextAction.icon === "plus" ? (
                <Plus className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              {contextAction.label}
            </Button>
          )}

          <Badge
            tone={dark ? "dark" : isMockMode ? "amber" : "green"}
            className="hidden font-mono-tech sm:inline-flex"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isMockMode ? "bg-amber-400" : "bg-emerald-400"
              }`}
            />
            {isMockMode ? "Park · Simulated" : "Park · Live API"}
          </Badge>

          <Button
            variant="outline"
            size="icon"
            className={cn(
              "relative h-8 w-8",
              dark
                ? "border-slate-700 bg-slate-900 text-slate-300 hover:border-teal-400/50 hover:bg-slate-800 hover:text-white"
                : "border-slate-200/90 text-slate-600 hover:border-teal-500/40 hover:text-teal-700",
            )}
            aria-label="Notifications and system telemetry"
            onClick={() => setStatusOpen(true)}
          >
            <Bell className="h-4 w-4" />
            <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-teal-400" />
          </Button>

          <Link
            to="/settings"
            aria-label="Workspace operator settings"
            className={cn(
              "flex items-center gap-2 rounded-full border py-1 pl-1.5 pr-3 transition-colors",
              dark
                ? "border-slate-700 bg-slate-900/90 text-slate-200 hover:border-teal-400/50 hover:bg-slate-800"
                : "border-slate-200/90 bg-slate-50/90 text-slate-700 hover:border-teal-500/40 hover:bg-white",
            )}
          >
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-500/20 text-teal-300 ring-1 ring-teal-400/30">
              <User className="h-3.5 w-3.5" />
            </div>
            <span className="hidden text-xs font-medium sm:inline">
              Plant Operator
            </span>
          </Link>
        </div>
      </header>

      {/* Functional System Telemetry & Diagnostics Dialog */}
      <Dialog open={statusOpen} onOpenChange={setStatusOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-teal-600" />
              System Telemetry & Workspace Status
            </DialogTitle>
            <DialogDescription>
              Active ThermalBank runtime connection and subsystem integration boundaries
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between rounded-md border bg-slate-50/80 px-3 py-2.5">
              <span className="text-slate-600">Data Source Mode</span>
              <Badge tone={isMockMode ? "amber" : "green"}>
                {isMockMode ? "Mock Service (Sample Park)" : "Live Backend API"}
              </Badge>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-md border bg-slate-50/80 px-3 py-2.5">
              <span className="shrink-0 text-slate-600">API Endpoint</span>
              <code className="truncate font-mono-tech text-[11px] text-slate-800">
                {RESOLVED_BASE_URL}
              </code>
            </div>
            <div className="flex items-center justify-between rounded-md border bg-slate-50/80 px-3 py-2.5">
              <span className="text-slate-600">3D Digital Twin Boundary</span>
              <Badge tone="teal">Isolated · Member 4 Contract</Badge>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setStatusOpen(false)}>
              Close
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setStatusOpen(false);
                navigate("/settings");
              }}
            >
              <Settings className="h-3.5 w-3.5" />
              System Diagnostics
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
