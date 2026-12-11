import * as React from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Header } from "@/components/layout/Header";
import { NAV_ITEMS, Sidebar } from "@/components/layout/Sidebar";
import { PageTransition } from "@/components/motion/MotionPrimitives";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { TooltipProvider } from "@/components/ui/primitives";
import { frontendConfig } from "@/lib/env";
import { loadUiPreferences, subscribeUiPreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";

export function AppLayout() {
  const [collapsed, setCollapsed] = React.useState(
    () => loadUiPreferences().sidebarCollapsedByDefault,
  );
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const { pathname } = useLocation();

  React.useEffect(() => {
    return subscribeUiPreferences((prefs) => {
      setCollapsed(prefs.sidebarCollapsedByDefault);
    });
  }, []);

  const currentNav = NAV_ITEMS.find((item) =>
    item.to === "/" ? pathname === "/" : pathname.startsWith(item.to),
  );
  const pageTitle = currentNav?.label ?? "ThermalBank";

  return (
    <TooltipProvider>
      <div className="tb-grid-light flex min-h-screen text-slate-900">
        {/* Desktop Graphite & Mineral Navigation Rail */}
        <aside
          className={cn(
            "hidden shrink-0 transition-[width] duration-200 ease-out lg:block",
            collapsed ? "w-[68px]" : "w-64",
          )}
        >
          <div className="sticky top-0 h-screen">
            <Sidebar collapsed={collapsed} onToggleCollapse={() => setCollapsed((c) => !c)} />
          </div>
        </aside>

        {/* Mobile Navigation Drawer */}
        <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
          <DialogContent
            side="left"
            className="border-r-slate-800 bg-[#1c1f24] p-0 text-slate-100 lg:hidden [&_button]:text-slate-300"
          >
            <Sidebar collapsed={false} onNavigate={() => setMobileOpen(false)} />
          </DialogContent>
        </Dialog>

        {/* Hybrid Workspace Surface */}
        <div className="flex min-w-0 flex-1 flex-col">
          <Header
            title={pageTitle}
            onOpenMobileNav={() => setMobileOpen(true)}
            dark={false}
          />
          <main className="flex-1 p-4 sm:p-6 lg:p-8">
            {frontendConfig.configError && (
              <div
                role="alert"
                className="mx-auto mb-4 max-w-[1440px] rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-900"
              >
                <strong className="font-semibold">Frontend Configuration Required:</strong>{" "}
                {frontendConfig.configError}
              </div>
            )}
            <PageTransition routeKey={pathname} className="mx-auto max-w-[1440px]">
              <Outlet />
            </PageTransition>
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
