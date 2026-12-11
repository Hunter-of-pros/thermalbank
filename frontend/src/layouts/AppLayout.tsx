import * as React from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Header } from "@/components/layout/Header";
import { NAV_ITEMS, Sidebar } from "@/components/layout/Sidebar";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { TooltipProvider } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export function AppLayout() {
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const { pathname } = useLocation();

  const currentNav = NAV_ITEMS.find((item) =>
    item.to === "/" ? pathname === "/" : pathname.startsWith(item.to),
  );
  const pageTitle = currentNav?.label ?? "ThermalBank";

  return (
    <TooltipProvider>
      <div className="flex min-h-screen bg-slate-50 text-slate-900">
        {/* Desktop sidebar */}
        <aside
          className={cn(
            "hidden shrink-0 transition-[width] duration-200 lg:block",
            collapsed ? "w-16" : "w-64",
          )}
        >
          <div className="sticky top-0 h-screen">
            <Sidebar collapsed={collapsed} onToggleCollapse={() => setCollapsed((c) => !c)} />
          </div>
        </aside>

        {/* Mobile drawer */}
        <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
          <DialogContent side="left" className="p-0 lg:hidden">
            <Sidebar collapsed={false} onNavigate={() => setMobileOpen(false)} />
          </DialogContent>
        </Dialog>

        {/* Main workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          <Header title={pageTitle} onOpenMobileNav={() => setMobileOpen(true)} />
          <main className="flex-1 p-4 sm:p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
