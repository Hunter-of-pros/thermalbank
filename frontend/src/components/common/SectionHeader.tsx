import * as React from "react";
import { cn } from "@/lib/utils";

interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  dark?: boolean;
  className?: string;
}

export function SectionHeader({
  eyebrow,
  title,
  description,
  actions,
  dark = false,
  className,
}: SectionHeaderProps) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="space-y-1">
        {eyebrow && (
          <p
            className={cn(
              "font-mono-tech text-[11px] font-medium uppercase tracking-[0.14em]",
              dark ? "text-teal-400" : "text-teal-700",
            )}
          >
            {eyebrow}
          </p>
        )}
        <h2
          className={cn(
            "font-display text-xl font-semibold tracking-tight sm:text-2xl",
            dark ? "text-white" : "text-slate-950",
          )}
        >
          {title}
        </h2>
        {description && (
          <p
            className={cn(
              "max-w-2xl text-sm",
              dark ? "text-slate-400" : "text-slate-600",
            )}
          >
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
