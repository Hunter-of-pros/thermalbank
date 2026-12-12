import samplePark from "@shared/sample-data/industrial-park.json";
import { Box, Eye, EyeOff, Maximize2, Minimize2, Play, SlidersHorizontal, X } from "lucide-react";
import * as React from "react";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/primitives";
import { IndustrialParkScene } from "@/digital-twin/scenes/IndustrialParkScene";
import { fmtEnergy, fmtNumber, fmtPct } from "@/lib/format";
import { loadUiPreferences, subscribeUiPreferences } from "@/lib/preferences";
import { cn, humanize } from "@/lib/utils";
import { api } from "@/services";
import type {
  DigitalTwinCanvasProps,
  Factory,
  OptimizationMode,
  SimulationRequest,
  SimulationResult,
  SimulationSettings,
} from "@/types";

const DEFAULT_SIM_SETTINGS = samplePark.default_simulation_request.settings as SimulationSettings;
const OPTIMIZATION_MODES: OptimizationMode[] = [
  "rule_based",
  "cost_minimization",
  "co2_minimization",
  "exergy_maximization",
];

const DigitalTwinScene =
  IndustrialParkScene as unknown as React.ComponentType<DigitalTwinCanvasProps>;

const LazyCommandParkViewport = React.lazy(
  () => import("@/components/twin/CommandParkViewport"),
);

interface DigitalTwinPanelProps {
  visualization?: DigitalTwinCanvasProps["visualization"];
  simulationResult?: SimulationResult | null;
  factories?: Factory[];
  onSimulationComplete?: (result: SimulationResult) => void;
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
  factories = [],
  onSimulationComplete,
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
  const [fsResult, setFsResult] = React.useState<SimulationResult | null>(null);
  const [isRunningFullscreen, setIsRunningFullscreen] = React.useState(false);
  const [runErrorFullscreen, setRunErrorFullscreen] = React.useState<string | null>(null);
  const [showRunOptions, setShowRunOptions] = React.useState(false);

  const [scenarioName, setScenarioName] = React.useState(
    () => simulationResult?.scenario_name ?? samplePark.default_simulation_request.scenario_name,
  );
  const [durationHours, setDurationHours] = React.useState(
    () => String(simulationResult?.settings.duration_hours ?? DEFAULT_SIM_SETTINGS.duration_hours),
  );
  const [ambientTempC, setAmbientTempC] = React.useState(
    () => String(simulationResult?.settings.ambient_temp_c ?? DEFAULT_SIM_SETTINGS.ambient_temp_c),
  );
  const [optimizationMode, setOptimizationMode] = React.useState<OptimizationMode>(
    () => simulationResult?.settings.optimization_mode ?? DEFAULT_SIM_SETTINGS.optimization_mode,
  );
  const [selectedRunFactoryIds, setSelectedRunFactoryIds] = React.useState<string[]>([]);

  const containerRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    setFsResult(null);
    if (simulationResult) {
      setScenarioName(simulationResult.scenario_name);
      setDurationHours(String(simulationResult.settings.duration_hours));
      setAmbientTempC(String(simulationResult.settings.ambient_temp_c));
      setOptimizationMode(simulationResult.settings.optimization_mode);
    }
  }, [simulationResult]);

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
      if (!active) {
        setShowRunOptions(false);
      }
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

  const effectiveResult = fsResult ?? simulationResult ?? null;
  const effectiveVisualization = fsResult?.visualization ?? visualization ?? null;
  const effectiveLoading = isLoading || isRunningFullscreen;

  const toggleRunFactory = (factoryId: string) => {
    setSelectedRunFactoryIds((prev) =>
      prev.includes(factoryId) ? prev.filter((id) => id !== factoryId) : [...prev, factoryId],
    );
  };

  const handleRunInFullscreen = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isRunningFullscreen) return;

    const parsedDuration = Number(durationHours);
    const parsedAmbient = Number(ambientTempC);
    if (!Number.isFinite(parsedDuration) || parsedDuration <= 0 || parsedDuration > 8760) {
      setRunErrorFullscreen("Duration must be between > 0 and 8760 hours.");
      return;
    }
    if (!Number.isFinite(parsedAmbient) || parsedAmbient < -50 || parsedAmbient > 60) {
      setRunErrorFullscreen("Ambient temperature must be between -50 and 60 °C.");
      return;
    }

    const trimmedName = scenarioName.trim() || "Fullscreen Presentation Run";
    const baseSettings = effectiveResult?.settings ?? DEFAULT_SIM_SETTINGS;
    const requestPayload: SimulationRequest = {
      scenario_name: trimmedName,
      factory_ids: selectedRunFactoryIds.length > 0 ? selectedRunFactoryIds : null,
      settings: {
        ...baseSettings,
        duration_hours: parsedDuration,
        ambient_temp_c: parsedAmbient,
        optimization_mode: optimizationMode,
      },
      include_visualization: true,
    };

    setIsRunningFullscreen(true);
    setRunErrorFullscreen(null);
    try {
      const nextResult = await api.runSimulation(requestPayload);
      setFsResult(nextResult);
      onSimulationComplete?.(nextResult);
    } catch (err) {
      setRunErrorFullscreen(
        err instanceof Error ? err.message : "Failed to run simulation.",
      );
    } finally {
      setIsRunningFullscreen(false);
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
                  visualization={effectiveVisualization}
                  selectedFactoryId={normalizedSelectedId}
                  onSelectFactory={handleSelect}
                  showRejectedHeat={showRejectedHeat}
                  isLoading={effectiveLoading}
                />
              </React.Suspense>
            }
          >
            <React.Suspense fallback={<ViewportLoadingPlaceholder dark={dark} />}>
              <DigitalTwinScene
                visualization={effectiveVisualization}
                selectedFactoryId={normalizedSelectedId}
                onSelectFactory={handleSelect}
                showRejectedHeat={showRejectedHeat}
                isLoading={effectiveLoading}
              />
            </React.Suspense>
          </ErrorBoundary>

          {isFullscreen && (
            <>
              <div className="pointer-events-none absolute right-3.5 top-3.5 z-20 flex flex-wrap items-center justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={effectiveLoading}
                  aria-label="Run Simulation"
                  className="pointer-events-auto bg-teal-600 text-white hover:bg-teal-500"
                  onClick={() => {
                    void handleRunInFullscreen();
                  }}
                >
                  <Play className="h-3.5 w-3.5" />
                  {isRunningFullscreen ? "Running..." : "Run Simulation"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label="Simulation Options"
                  aria-expanded={showRunOptions}
                  className={cn(
                    "pointer-events-auto border-slate-500/50 bg-slate-900/90 text-slate-100 hover:bg-slate-800 hover:text-white",
                    showRunOptions && "border-teal-400/70 bg-slate-800 text-teal-200",
                  )}
                  onClick={() => setShowRunOptions((prev) => !prev)}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Options
                </Button>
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

              <div className="pointer-events-none absolute bottom-3.5 right-3.5 z-20 flex flex-col items-end gap-2.5">
                {runErrorFullscreen && (
                  <div
                    role="alert"
                    className="pointer-events-auto flex w-[340px] max-w-[calc(100vw-2rem)] items-center justify-between gap-2 rounded-lg border border-rose-400/50 bg-rose-950/90 px-3 py-2 text-xs text-rose-100 shadow-xl backdrop-blur-md"
                  >
                    <span>{runErrorFullscreen}</span>
                    <button
                      type="button"
                      onClick={() => setRunErrorFullscreen(null)}
                      aria-label="Dismiss simulation error"
                      className="rounded p-0.5 text-rose-200 hover:bg-rose-900"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {showRunOptions && (
                  <form
                    data-testid="fullscreen-run-options"
                    onSubmit={(e) => {
                      void handleRunInFullscreen(e);
                    }}
                    className="pointer-events-auto w-[340px] max-w-[calc(100vw-2rem)] space-y-2.5 rounded-xl border border-teal-400/35 bg-slate-900/95 p-3.5 text-xs text-slate-100 shadow-2xl backdrop-blur-md"
                  >
                    <div className="flex items-center justify-between border-b border-slate-700/80 pb-2">
                      <span className="font-semibold text-slate-50">Fullscreen Simulation Options</span>
                      <button
                        type="button"
                        onClick={() => setShowRunOptions(false)}
                        aria-label="Close simulation options"
                        className="rounded p-0.5 text-slate-400 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="fs-scenario-name" className="block text-[11px] text-slate-300">
                        Scenario Name
                      </label>
                      <input
                        id="fs-scenario-name"
                        type="text"
                        value={scenarioName}
                        onChange={(e) => setScenarioName(e.target.value)}
                        className="w-full rounded-md border border-slate-700 bg-slate-950/90 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label htmlFor="fs-duration-hours" className="block text-[11px] text-slate-300">
                          Duration (h)
                        </label>
                        <input
                          id="fs-duration-hours"
                          type="number"
                          step="1"
                          min="1"
                          max="8760"
                          value={durationHours}
                          onChange={(e) => setDurationHours(e.target.value)}
                          className="w-full rounded-md border border-slate-700 bg-slate-950/90 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
                        />
                        <div className="flex gap-1 pt-0.5">
                          {[4, 12, 24].map((hrs) => (
                            <button
                              key={hrs}
                              type="button"
                              onClick={() => setDurationHours(String(hrs))}
                              className={cn(
                                "rounded border px-1.5 py-0.5 text-[10px]",
                                Number(durationHours) === hrs
                                  ? "border-teal-400 bg-teal-500/20 text-teal-200"
                                  : "border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white",
                              )}
                            >
                              {hrs}h
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="fs-ambient-temp" className="block text-[11px] text-slate-300">
                          Ambient Temp (°C)
                        </label>
                        <input
                          id="fs-ambient-temp"
                          type="number"
                          step="0.5"
                          min="-50"
                          max="60"
                          value={ambientTempC}
                          onChange={(e) => setAmbientTempC(e.target.value)}
                          className="w-full rounded-md border border-slate-700 bg-slate-950/90 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="fs-opt-mode" className="block text-[11px] text-slate-300">
                        Optimization Mode
                      </label>
                      <select
                        id="fs-opt-mode"
                        value={optimizationMode}
                        onChange={(e) => setOptimizationMode(e.target.value as OptimizationMode)}
                        className="w-full rounded-md border border-slate-700 bg-slate-950/90 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
                      >
                        {OPTIMIZATION_MODES.map((mode) => (
                          <option key={mode} value={mode}>
                            {humanize(mode)}
                          </option>
                        ))}
                      </select>
                    </div>

                    {factories.length > 0 && (
                      <div className="space-y-1">
                        <span className="block text-[11px] text-slate-300">
                          Factories (all active if none selected)
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {factories.map((f) => {
                            const selected = selectedRunFactoryIds.includes(f.id);
                            return (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => toggleRunFactory(f.id)}
                                className={cn(
                                  "rounded border px-2 py-0.5 text-[11px] transition-colors",
                                  selected
                                    ? "border-teal-400 bg-teal-500/20 text-teal-200"
                                    : "border-slate-700 bg-slate-800/80 text-slate-300 hover:text-white",
                                )}
                              >
                                {f.name.replace(" (Simulated)", "")}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <Button
                      type="submit"
                      size="sm"
                      disabled={effectiveLoading}
                      className="w-full bg-teal-600 text-white hover:bg-teal-500"
                    >
                      <Play className="h-3.5 w-3.5" />
                      {isRunningFullscreen ? "Running Simulation..." : "Apply & Run Simulation"}
                    </Button>
                  </form>
                )}

                <FullscreenSimulationOverlay
                  simulationResult={effectiveResult}
                  visualization={effectiveVisualization}
                />
              </div>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
