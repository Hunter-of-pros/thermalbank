import { Bell, Menu, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";

interface HeaderProps {
  title: string;
  onOpenMobileNav: () => void;
}

export function Header({ title, onOpenMobileNav }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-white/95 px-4 backdrop-blur sm:px-6">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </Button>
        <h1 className="text-base font-semibold tracking-tight text-slate-900 sm:text-lg">{title}</h1>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <Badge tone="green" className="hidden sm:inline-flex">
          Industrial Park · Online
        </Badge>

        <Button variant="ghost" size="icon" className="relative text-slate-600" aria-label="Notifications">
          <Bell className="h-4 w-4" />
          <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-teal-600" />
        </Button>

        <div className="flex items-center gap-2 rounded-full border bg-slate-50 py-1 pl-1.5 pr-3">
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-600 text-white">
            <User className="h-3.5 w-3.5" />
          </div>
          <span className="hidden text-xs font-medium text-slate-700 sm:inline">Plant Operator</span>
        </div>
      </div>
    </header>
  );
}
