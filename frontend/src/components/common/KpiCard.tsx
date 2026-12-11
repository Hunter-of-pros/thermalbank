import { AnimatedMetricValue } from "@/components/motion/MotionPrimitives";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type KpiTone = "teal" | "green" | "cyan" | "amber" | "slate";

interface KpiCardProps {
  label: string;
  value: string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: KpiTone;
  dark?: boolean;
}

const ICON_TONES: Record<KpiTone, string> = {
  teal: "border-teal-500/20 bg-teal-500/10 text-teal-700",
  green: "border-emerald-500/20 bg-emerald-500/10 text-emerald-700",
  cyan: "border-cyan-500/20 bg-cyan-500/10 text-cyan-700",
  amber: "border-amber-500/25 bg-amber-500/10 text-amber-700",
  slate: "border-slate-300/80 bg-slate-100 text-slate-700",
};

const DARK_ICON_TONES: Record<KpiTone, string> = {
  teal: "border-teal-400/25 bg-teal-400/10 text-teal-300",
  green: "border-emerald-400/25 bg-emerald-400/10 text-emerald-300",
  cyan: "border-cyan-400/25 bg-cyan-400/10 text-cyan-300",
  amber: "border-amber-400/25 bg-amber-400/10 text-amber-300",
  slate: "border-slate-700 bg-slate-800/80 text-slate-300",
};

const TOP_ACCENT: Record<KpiTone, string> = {
  teal: "from-teal-500 via-cyan-400 to-transparent",
  green: "from-emerald-500 via-teal-400 to-transparent",
  cyan: "from-cyan-400 via-teal-400 to-transparent",
  amber: "from-amber-500 via-amber-400 to-transparent",
  slate: "from-slate-400 via-slate-300 to-transparent",
};

export function KpiCard({
  label,
  value,
  subtitle,
  icon: Icon,
  tone = "teal",
  dark = false,
}: KpiCardProps) {
  return (
    <Card
      className={cn(
        "tb-card-interactive relative overflow-hidden",
        dark && "border-slate-800 bg-slate-900/85 text-slate-100",
      )}
    >
      <div
        aria-hidden="true"
        className={cn("h-[2px] w-full bg-gradient-to-r", TOP_ACCENT[tone])}
      />
      <CardHeader className="flex flex-row items-center justify-between pb-2 pt-4">
        <CardTitle
          className={cn(
            "font-mono-tech text-[11px] font-semibold uppercase tracking-[0.07em]",
            dark ? "text-slate-400" : "text-slate-500",
          )}
        >
          {label}
        </CardTitle>
        <div
          className={cn(
            "flex h-8 w-8 items-center justify-center rounded-md border",
            dark ? DARK_ICON_TONES[tone] : ICON_TONES[tone],
          )}
        >
          <Icon className="h-4 w-4" />
        </div>
      </CardHeader>
      <CardContent>
        <p
          className={cn(
            "font-display text-2xl font-semibold tracking-tight tabular",
            dark ? "text-white" : "text-slate-950",
          )}
        >
          <AnimatedMetricValue value={value} />
        </p>
        {subtitle && (
          <p
            className={cn(
              "mt-1 text-xs",
              dark ? "text-slate-400" : "text-muted-foreground",
            )}
          >
            {subtitle}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
