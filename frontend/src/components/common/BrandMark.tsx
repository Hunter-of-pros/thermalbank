import { cn } from "@/lib/utils";

/**
 * Custom geometric SVG emblem representing a counter-flow industrial heat
 * exchanger and thermal bank core.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-teal-400/30 bg-slate-900 shadow-[0_0_18px_-4px_rgba(20,184,166,0.45)]",
        className,
      )}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-5 w-5"
      >
        {/* Outer precision hexagon thermal housing */}
        <path
          d="M14 2.5L24 8.25V19.75L14 25.5L4 19.75V8.25L14 2.5Z"
          stroke="#14B8A6"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {/* Counter-flow heat-exchange conduits */}
        <path
          d="M8.5 11H16.5L19.5 14M19.5 17H11.5L8.5 14"
          stroke="#22D3EE"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Central thermal energy core */}
        <circle cx="14" cy="14" r="2.1" fill="#F59E0B" />
      </svg>
    </div>
  );
}
