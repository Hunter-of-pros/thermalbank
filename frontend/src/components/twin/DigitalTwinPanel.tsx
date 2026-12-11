import { Box, Eye, EyeOff, Maximize2, Minimize2, X } from "lucide-react";
import * as React from "react";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/primitives";
import { IndustrialParkScene } from "@/digital-twin/scenes/IndustrialParkScene";
import { fmtEnergy, fmtNumber, fmtPct } from "@/lib/format";
import { loadUiPreferences, subscribeUiPreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import type { DigitalTwinCanvasProps, SimulationResult } from "@/types";

const DigitalTwinScene =
  IndustrialParkScene as unknown as React.ComponentType<DigitalTwinCanvasProps>;

const LazyCommandParkViewport = React.lazy(
  () => import("@/components/twin/CommandParkViewport"),
);

interface DigitalTwinPanelProps {
  visualization?: DigitalTwinCanvasProps["visualization"];
  simulationResult?: SimulationResult | null;
  selectedFactoryId?: string | null;
  onSelectFactory?: (factoryId: string) => void;
  isLoading?: boolean;
  dark?: boolean;
}

function ViewportLoadingPlaceholder({ dark }: { dark: boolean }) {
  return (
    <div
      className={cn(
        "flex h-[480px] flex-col items-center justify-center rounded-lg border p-6 text-center sm:h-[540px]",
        dark
          ? "border-slate-800 bg-[#070c14] text-slate-300"
          : "border-dashed border-slate-300 bg-slate-50/70 text-slate-700",
      )}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-teal-500/15 text-teal-400">
        <Box className="h-5 w-5" />
      </div>
      <p className="font-display text-sm font-semibold">
        Loading 3D Industrial Park Command Viewport...
      </p>
      <p className="mt-1 max-w-md text-xs text-slate-400">
        Streaming spatial park geometry and thermal pipeline conduits
      </p>
    </div>
  );
}

interface FullscreenSimOverlayProps {
  simulationResult: SimulationResult | null | undefined;
  visualization: DigitalTwinCanvasProps["visualization"];
}

function FullscreenSimulationOverlay({
  simulationResult,
  visualization,
}: FullscreenSimOverlayProps) {
  const eb = simulationResult?.energy_balance;
  const st = simulationResult?.storage_state;

  const storageSocPct = st?.fill_pct ?? visualization?.storage_fill_pct ?? null;
  const storageEnergyKwh = st?.final_energy_kwh ?? visualization?.storage_energy_kwh ?? null;

  return (
    <div
      data-testid="fullscreen-sim-overlay"
      className="pointer-events-auto w-[340px] max-w-[calc(100vw-2rem)] rounded-xl border border-slate-400/25 bg-slate-900/90 p-3.5 text-xs text-slate-100 shadow-2xl backdrop-blur-md"
    >
      <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-slate-700/80 pb-2">
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-50">
            {simulationResult?.scenario_name ?? "Simulation Telemetry"}
          </p>
          <p className="text-[11px] text-slate-400">Live SimulationResult Summary</p>
        </div>
        {eb ? (
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              eb.is_balanced
                ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30"
                : "bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/30"
            }`}
          >
            {eb.is_balanced ? "Balanced" : "Imbalanced"}
          </span>
        ) : (
          <span className="shrink-0 rounded-full bg-slate-700/70 px-2 py-0.5 text-[11px] text-slate-300">
            Standby
          </span>
        )}
      </div>

      {simulationResult && eb ? (
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
          <div>
            <dt className="text-[11px] text-slate-400">Duration</dt>
            <dd className="font-semibold tabular-nums text-slate-50">
              {fmtNumber(simulationResult.settings.duration_hours, 1)} h
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-slate-400">Heat Recovered</dt>
            <dd className="font-semibold tabular-nums text-emerald-300">
              {fmtEnergy(eb.total_recoverable_heat_kwh)}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-slate-400">Heat Transferred</dt>
            <dd className="font-semibold tabular-nums text-orange-300">
              {fmtEnergy(eb.transferred_heat_delivered_kwh)}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-slate-400">Storage SOC &amp; Energy</dt>
            <dd className="font-semibold tabular-nums text-sky-300">
              {storageSocPct !== null && storageEnergyKwh !== null
                ? `${fmtPct(storageSocPct)} · ${fmtEnergy(storageEnergyKwh)}`
                : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-slate-400">ORC Electricity</dt>
            <dd className="font-semibold tabular-nums text-violet-300">
              {fmtEnergy(eb.electricity_generated_kwh)}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-slate-400">Rejected Heat</dt>
            <dd className="font-semibold tabular-nums text-slate-200">
              {fmtEnergy(eb.rejected_heat_kwh)}
            </dd>
          </div>
        </dl>
      ) : (
        <p className="text-[11px] leading-relaxed text-slate-300">
          Run a simulation to display live energy balance, transfer, storage, and ORC output.
        </p>
      )}
    </div>
  );
}

/**
 * Integration boundary for Member 4's 3D Digital Twin (`IndustrialParkScene`).
 * Passes `DigitalTwinCanvasProps` unchanged and supports native Fullscreen presentation.
 */
export function DigitalTwinPanel({
  visualization = null,
  simulationResult = null,
  selectedFactoryId = null,
  onSelectFactory,
  isLoading = false,
  dark = false,
}: DigitalTwinPanelProps) {
  const [showRejectedHeat, setShowRejectedHeat] = React.useState(
    () => loadUiPreferences().showRejectedHeatByDefault,
  );
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [fullscreenError, setFullscreenError] = React.useState<string | null>(null);
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    return subscribeUiPreferences((prefs) => {
      setShowRejectedHeat(prefs.showRejectedHeatByDefault);
    });
  }, []);

  React.useEffect(() => {
    const syncFullscreenState = () => {
      const fsElement =
        document.fullscreenElement ??
        (document as Document & { webkitFullscreenElement?: Element | null })
          .webkitFullscreenElement ??
        null;
      const active = Boolean(containerRef.current && fsElement === containerRef.current);
      setIsFullscreen(active);
      window.dispatchEvent(new Event("resize"));
      if (typeof window.requestAnimationFrame === "function") {
        window.requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
      }
    };

    document.addEventListener("fullscreenchange", syncFullscreenState);
    document.addEventListener("webkitfullscreenchange", syncFullscreenState);
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreenState);
      document.removeEventListener("webkitfullscreenchange", syncFullscreenState);
    };
  }, []);

  const handleEnterFullscreen = async () => {
    setFullscreenError(null);
    const target = containerRef.current as
      | (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void })
      | null;
    if (!target) return;

    const requestFn = target.requestFullscreen ?? target.webkitRequestFullscreen;
    if (typeof requestFn !== "function") {
      setFullscreenError("Fullscreen API is not supported in this browser.");
      return;
    }

    try {
      await requestFn.call(target);
    } catch (err) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : "";
      setFullscreenError(`Unable to enter fullscreen mode${detail}.`);
    }
  };

  const handleExitFullscreen = async () => {
    setFullscreenError(null);
    const docWithWebkit = document as Document & {
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const exitFn = document.exitFullscreen ?? docWithWebkit.webkitExitFullscreen;
    if (typeof exitFn !== "function") {
      setIsFullscreen(false);
      return;
    }

    try {
      await exitFn.call(document);
    } catch (err) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : "";
      setFullscreenError(`Unable to exit fullscreen mode${detail}.`);
    }
  };

  const normalizedSelectedId = selectedFactoryId || null;
  const handleSelect = React.useCallback(
    (factoryId: string) => {
      if (!onSelectFactory) return;
      onSelectFactory(factoryId);
    },
    [onSelectFactory],
  );

  return (
    <Card
      className={cn(
        dark &&
          "border-slate-800/90 bg-slate-950/75 text-slate-100 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.75)]",
      )}
    >
      <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-4 space-y-0 pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className={cn(dark && "text-white")}>
              Industrial Park 3D Digital Twin
            </CardTitle>
            <Badge tone={dark ? "dark" : "teal"} className="font-mono-tech">
              DigitalTwinCanvasProps · Boundary Active
            </Badge>
          </div>
          <CardDescription className={cn("mt-0.5", dark && "text-slate-400")}>
            Spatial waste-heat recovery, storage SoC, and ORC generation driven by SimulationResult.visualization
          </CardDescription>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className={cn(
              dark &&
                "border-slate-700 bg-slate-900/90 text-slate-200 hover:border-teal-400/50 hover:bg-slate-800 hover:text-white",
            )}
            onClick={() => setShowRejectedHeat((prev) => !prev)}
          >
            {showRejectedHeat ? (
              <Eye className="h-3.5 w-3.5 text-teal-400" />
            ) : (
              <EyeOff className="h-3.5 w-3.5 text-slate-400" />
            )}
            {showRejectedHeat ? "Rejected Heat: On" : "Rejected Heat: Off"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            title="Enter Fullscreen"
            aria-label="Enter Fullscreen"
            className={cn(
              dark &&
                "border-slate-700 bg-slate-900/90 text-slate-200 hover:border-teal-400/50 hover:bg-slate-800 hover:text-white",
            )}
            onClick={() => {
              void handleEnterFullscreen();
            }}
          >
            <Maximize2 className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>

      <CardContent>
        {fullscreenError && !isFullscreen && (
          <div
            role="alert"
            className="mb-3 flex items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
          >
            <span>{fullscreenError}</span>
            <button
              type="button"
              onClick={() => setFullscreenError(null)}
              className="rounded p-0.5 text-amber-700 hover:bg-amber-100"
              aria-label="Dismiss fullscreen notice"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        <div
          ref={containerRef}
          data-testid="digital-twin-container"
          className={
            isFullscreen
              ? "relative h-screen w-screen overflow-hidden bg-[#0b1220]"
              : "relative h-[520px] w-full overflow-hidden rounded-lg border border-slate-800 bg-[#0b1220] sm:h-[540px]"
          }
        >
          <ErrorBoundary
            fallback={
              <React.Suspense fallback={<ViewportLoadingPlaceholder dark={dark} />}>
                <LazyCommandParkViewport
                  visualization={visualization}
                  selectedFactoryId={normalizedSelectedId}
                  onSelectFactory={handleSelect}
                  showRejectedHeat={showRejectedHeat}
                  isLoading={isLoading}
                />
              </React.Suspense>
            }
          >
            <React.Suspense fallback={<ViewportLoadingPlaceholder dark={dark} />}>
              <DigitalTwinScene
                visualization={visualization}
                selectedFactoryId={normalizedSelectedId}
                onSelectFactory={handleSelect}
                showRejectedHeat={showRejectedHeat}
                isLoading={isLoading}
              />
            </React.Suspense>
          </ErrorBoundary>

          {isFullscreen && (
            <>
              <div className="pointer-events-none absolute right-3.5 top-3.5 z-20 flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="pointer-events-auto border-slate-500/50 bg-slate-900/90 text-slate-100 hover:bg-slate-800 hover:text-white"
                  onClick={() => setShowRejectedHeat((prev) => !prev)}
                >
                  {showRejectedHeat ? (
                    <Eye className="h-3.5 w-3.5 text-teal-400" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                  )}
                  {showRejectedHeat ? "Rejected Heat: On" : "Rejected Heat: Off"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  title="Exit Fullscreen (Esc)"
                  aria-label="Exit Fullscreen"
                  className="pointer-events-auto border-sky-400/50 bg-slate-900/90 text-slate-50 hover:bg-slate-800 hover:text-white"
                  onClick={() => {
                    void handleExitFullscreen();
                  }}
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                  Exit Fullscreen
                </Button>
              </div>

              <div className="pointer-events-none absolute bottom-3.5 right-3.5 z-20">
                <FullscreenSimulationOverlay
                  simulationResult={simulationResult}
                  visualization={visualization}
                />
              </div>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
