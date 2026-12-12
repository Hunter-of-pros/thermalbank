import * as React from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { cn } from "@/lib/utils";

/**
 * Route-level entrance transition with full reduced-motion accessibility support.
 */
export function PageTransition({
  routeKey,
  className,
  children,
}: {
  routeKey: string;
  className?: string;
  children: React.ReactNode;
}) {
  const reducedMotion = useReducedMotion();

  return (
    <div
      key={routeKey}
      className={cn(!reducedMotion && "tb-animate-reveal", className)}
    >
      {children}
    </div>
  );
}

/**
 * Staggered reveal item for metric grids, technical cards, and panels.
 */
export function StaggerItem({
  index = 0,
  className,
  children,
}: {
  index?: number;
  className?: string;
  children: React.ReactNode;
}) {
  const reducedMotion = useReducedMotion();
  const delayMs = Math.min(index * 45, 270);

  return (
    <div
      className={cn(!reducedMotion && "tb-animate-reveal", className)}
      style={reducedMotion ? undefined : { animationDelay: `${delayMs}ms` }}
    >
      {children}
    </div>
  );
}

interface ParsedMetric {
  prefix: string;
  target: number;
  decimals: number;
  useGrouping: boolean;
  suffix: string;
}

const METRIC_PATTERN = /^([^0-9+-]*?)([+-]?\d[\d,]*(?:\.\d+)?)(.*)$/;

function parseFormattedMetric(formatted: string): ParsedMetric | null {
  // Skip multi-number ranges or composite ratios such as "500 kW – 5.0 MW" or "94.0% / 94.0%"
  if (formatted.includes("/") || formatted.includes("–") || formatted.includes("→")) {
    return null;
  }
  const match = METRIC_PATTERN.exec(formatted.trim());
  if (!match) return null;

  const [, prefix, rawNum, suffix] = match;
  // Reject strings whose suffix contains additional digits (e.g. "R245fa" or "v1.0.0")
  if (/\d/.test(suffix)) return null;

  const clean = rawNum.replace(/,/g, "");
  const target = Number(clean);
  if (!Number.isFinite(target)) return null;

  const dotIdx = clean.indexOf(".");
  const decimals = dotIdx === -1 ? 0 : clean.length - dotIdx - 1;
  const useGrouping = rawNum.includes(",") || Math.abs(target) >= 1000;

  return { prefix, target, decimals, useGrouping, suffix };
}

/**
 * Smoothly interpolates numeric values inside pre-formatted engineering strings
 * (e.g. "14.6 MW", "69.5%", "$7,968", "34.1 t CO₂") while preserving exact units
 * and snapping immediately when prefers-reduced-motion is active.
 */
export function AnimatedMetricValue({
  value,
  durationMs = 520,
  className,
}: {
  value: string;
  durationMs?: number;
  className?: string;
}) {
  const reducedMotion = useReducedMotion();
  const parsed = React.useMemo(() => parseFormattedMetric(value), [value]);
  const [display, setDisplay] = React.useState<string>(value);
  const previousTargetRef = React.useRef<number>(parsed ? 0 : Number.NaN);

  React.useEffect(() => {
    if (!parsed || reducedMotion) {
      setDisplay(value);
      if (parsed) previousTargetRef.current = parsed.target;
      return;
    }

    const startValue = Number.isFinite(previousTargetRef.current)
      ? previousTargetRef.current
      : 0;
    const endValue = parsed.target;
    previousTargetRef.current = endValue;

    if (Math.abs(endValue - startValue) < 1e-9) {
      setDisplay(value);
      return;
    }

    const formatter = new Intl.NumberFormat("en-US", {
      minimumFractionDigits: parsed.decimals,
      maximumFractionDigits: parsed.decimals,
      useGrouping: parsed.useGrouping,
    });

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Cubic ease-out for crisp engineering readout settling
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startValue + (endValue - startValue) * eased;

      if (progress < 1) {
        setDisplay(`${parsed.prefix}${formatter.format(current)}${parsed.suffix}`);
        rafId = window.requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, parsed, reducedMotion, durationMs]);

  return <span className={cn("tabular", className)}>{display}</span>;
}
