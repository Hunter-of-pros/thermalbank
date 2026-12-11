import { Activity, Droplets, Flame, Gauge, Play, Power, Thermometer, Zap } from "lucide-react";
import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { KpiCard } from "@/components/common/KpiCard";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/StateViews";
import { ORCConfigForm, WORKING_FLUID_LABELS } from "@/components/forms/ORCConfigForm";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Badge, type BadgeTone } from "@/components/ui/primitives";
import { useApi } from "@/hooks/useApi";
import { fmtDateTime, fmtEnergy, fmtNumber, fmtPct, fmtPower, fmtTemp } from "@/lib/format";
import { humanize } from "@/lib/utils";
import { api, isMockMode } from "@/services";

const LazyORCEnergyViewport = React.lazy(
  () => import("@/components/twin/ORCEnergyViewport"),
);
import type {
  ORCConfigurationUpdate,
  ORCOperatingStatus,
  ORCSimulateRequest,
  ORCSimulateResult,
} from "@/types";

const STATUS_TONES: Record<ORCOperatingStatus, BadgeTone> = {
  generating: "green",
  standby: "blue",
  overloaded: "amber",
  offline: "neutral",
};

interface SimFormErrors {
  thermal_input_kw?: string;
  source_temp_c?: string;
  duration_hours?: string;
  ambient_temp_c?: string;
}

export function ORCEnergyPage() {
  const { data: config, isLoading, error, refetch } = useApi(() => api.getORCConfig(), []);
  const [isSaving, setIsSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = React.useState<string | null>(null);

  // Standalone ORC simulation state
  const [thermalInputKw, setThermalInputKw] = React.useState("2500");
  const [sourceTempC, setSourceTempC] = React.useState("260");
  const [durationHours, setDurationHours] = React.useState("8");
  const [ambientTempC, setAmbientTempC] = React.useState("28");
  const [simFieldErrors, setSimFieldErrors] = React.useState<SimFormErrors>({});
  const [isSimulating, setIsSimulating] = React.useState(false);
  const [simError, setSimError] = React.useState<string | null>(null);
  const [simResult, setSimResult] = React.useState<ORCSimulateResult | null>(null);
  const [lastRequest, setLastRequest] = React.useState<ORCSimulateRequest | null>(null);

  const handleUpdateConfig = async (payload: ORCConfigurationUpdate) => {
    if (isSaving) return;
    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(null);
    try {
      await api.updateORCConfig(payload);
      setSaveSuccess("ORC configuration updated.");
      refetch();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to update ORC configuration.");
    } finally {
      setIsSaving(false);
    }
  };

  const parseFinite = (raw: string): number | null => {
    if (raw.trim() === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  };

  const executeSimulation = async (payload: ORCSimulateRequest) => {
    if (isSimulating) return;
    setIsSimulating(true);
    setSimError(null);
    setLastRequest(payload);
    try {
      const res = await api.simulateORC(payload);
      setSimResult(res);
    } catch (err) {
      setSimError(err instanceof Error ? err.message : "ORC simulation failed.");
    } finally {
      setIsSimulating(false);
    }
  };

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSimulating) return;

    const nextErrors: SimFormErrors = {};
    const thKw = parseFinite(thermalInputKw);
    const srcT = parseFinite(sourceTempC);
    const durH = parseFinite(durationHours);
    const ambT = parseFinite(ambientTempC);

    if (thKw === null || thKw < 0) {
      nextErrors.thermal_input_kw = "Must be >= 0 kW.";
    }
    if (srcT === null || srcT <= 0) {
      nextErrors.source_temp_c = "Must be > 0 °C.";
    }
    if (durH === null || durH <= 0 || durH > 8760) {
      nextErrors.duration_hours = "Must be > 0 and <= 8760 h.";
    }
    if (ambT === null || ambT < -50 || ambT > 60) {
      nextErrors.ambient_temp_c = "Must be between -50 and 60 °C.";
    }

    setSimFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    await executeSimulation({
      thermal_input_kw: Number(thermalInputKw),
      source_temp_c: Number(sourceTempC),
      duration_hours: Number(durationHours),
      ambient_temp_c: Number(ambientTempC),
    });
  };

  if (isLoading) return <LoadingState rows={4} />;
  if (error || !config) {
    return <ErrorState message={error ?? "Unable to load ORC configuration."} onRetry={refetch} />;
  }

  const breakdownData = simResult
    ? [
        {
          category: "Net Electricity (kWh)",
          energy_kwh: simResult.net_electricity_kwh,
          color: "#10b981",
        },
        {
          category: "Parasitic Loss (kWh)",
          energy_kwh: simResult.parasitic_loss_kwh,
          color: "#f59e0b",
        },
        {
          category: "Rejected Heat (kWh)",
          energy_kwh: simResult.rejected_heat_kwh,
          color: "#64748b",
        },
      ]
    : [];

  return (
    <div className="space-y-8">
      <section className="border-b border-[#dcd6c8] pb-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <div className="flex items-center gap-2">
              {isMockMode && <Badge tone="amber">Mock ORC</Badge>}
              <span className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#15803d]">
                Organic Rankine Cycle · Updated {fmtDateTime(config.updated_at)}
              </span>
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#1c1f24] sm:text-4xl">
              TURN WASTE HEAT.
              <br />
              <span className="text-[#15803d]">GENERATE POWER.</span>
            </h1>
            <p className="text-sm text-slate-600">
              Explore how suitable industrial waste heat can be converted into electricity through Organic Rankine Cycle technology.
            </p>
          </div>
        </div>
      </section>

      <React.Suspense
        fallback={
          <div className="flex h-[430px] items-center justify-center rounded-lg border border-[#d5cfc2] bg-[#1c1f24] font-mono-tech text-xs text-slate-300">
            Loading 3D ORC Turbine & Generator...
          </div>
        }
      >
        <LazyORCEnergyViewport config={config} simResult={simResult} />
      </React.Suspense>

      {/* ORC Configuration Overview KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <KpiCard
          label="Configuration Availability"
          value={config.is_enabled ? "Enabled" : "Disabled"}
          subtitle="Configured availability (run simulation for operating status)"
          icon={Power}
          tone={config.is_enabled ? "green" : "slate"}
        />
        <KpiCard
          label="Working Fluid"
          value={WORKING_FLUID_LABELS[config.working_fluid]}
          subtitle="Organic Rankine Cycle medium"
          icon={Droplets}
          tone="teal"
        />
        <KpiCard
          label="Thermal Input Range"
          value={`${fmtPower(config.min_thermal_input_kw)} – ${fmtPower(config.max_thermal_input_kw)}`}
          subtitle="Minimum to maximum thermal input"
          icon={Flame}
          tone="teal"
        />
        <KpiCard
          label="Min / Nominal Input Temp"
          value={`${fmtTemp(config.min_input_temp_c)} / ${fmtTemp(config.nominal_input_temp_c)}`}
          subtitle="Required source temperature thresholds"
          icon={Thermometer}
          tone="green"
        />
        <KpiCard
          label="Electrical Efficiency"
          value={fmtPct(config.electrical_efficiency_pct)}
          subtitle="Nominal gross conversion efficiency"
          icon={Zap}
          tone="green"
        />
        <KpiCard
          label="Parasitic Load"
          value={fmtPct(config.parasitic_load_pct)}
          subtitle="Auxiliary pump and condenser load"
          icon={Gauge}
          tone="slate"
        />
      </div>

      {/* ORC Configuration Form */}
      <ORCConfigForm
        config={config}
        isSubmitting={isSaving}
        submitError={saveError}
        submitSuccess={saveSuccess}
        onSubmit={handleUpdateConfig}
      />

      {/* Standalone ORC Simulation */}
      <Card>
        <CardHeader>
          <CardTitle>Standalone ORC Electricity Simulation</CardTitle>
          <CardDescription>
            Evaluate ORC electrical output, parasitic losses, and condenser heat rejection for a waste-heat stream
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSimulate} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-start" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="sim-orc-kw">Thermal Input (kW) *</Label>
              <Input
                id="sim-orc-kw"
                type="number"
                step="any"
                value={thermalInputKw}
                onChange={(e) => setThermalInputKw(e.target.value)}
                aria-invalid={Boolean(simFieldErrors.thermal_input_kw)}
              />
              {simFieldErrors.thermal_input_kw && (
                <p className="text-xs text-rose-600">{simFieldErrors.thermal_input_kw}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sim-orc-temp">Source Temp (°C) *</Label>
              <Input
                id="sim-orc-temp"
                type="number"
                step="any"
                value={sourceTempC}
                onChange={(e) => setSourceTempC(e.target.value)}
                aria-invalid={Boolean(simFieldErrors.source_temp_c)}
              />
              {simFieldErrors.source_temp_c && (
                <p className="text-xs text-rose-600">{simFieldErrors.source_temp_c}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sim-orc-dur">Duration (hours) *</Label>
              <Input
                id="sim-orc-dur"
                type="number"
                step="any"
                value={durationHours}
                onChange={(e) => setDurationHours(e.target.value)}
                aria-invalid={Boolean(simFieldErrors.duration_hours)}
              />
              {simFieldErrors.duration_hours && (
                <p className="text-xs text-rose-600">{simFieldErrors.duration_hours}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sim-orc-amb">Ambient Temp (°C) *</Label>
              <Input
                id="sim-orc-amb"
                type="number"
                step="any"
                value={ambientTempC}
                onChange={(e) => setAmbientTempC(e.target.value)}
                aria-invalid={Boolean(simFieldErrors.ambient_temp_c)}
              />
              {simFieldErrors.ambient_temp_c && (
                <p className="text-xs text-rose-600">{simFieldErrors.ambient_temp_c}</p>
              )}
            </div>

            <div className="pt-5">
              <Button type="submit" className="w-full" disabled={isSimulating}>
                <Play className="h-4 w-4" />
                {isSimulating ? "Simulating..." : "Simulate ORC"}
              </Button>
            </div>
          </form>

          {simError && (
            <ErrorState
              message={simError}
              onRetry={lastRequest ? () => executeSimulation(lastRequest) : undefined}
            />
          )}

          {!simResult && !simError && (
            <EmptyState
              title="No ORC simulation run yet"
              description="Enter waste-heat stream parameters above and run a simulation to view electricity output and energy breakdown."
            />
          )}

          {simResult && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-slate-50/70 px-4 py-2.5">
                <div className="flex items-center gap-2 text-sm">
                  <Activity className="h-4 w-4 text-teal-600" />
                  <span className="font-medium text-slate-900">Simulated Operating Status</span>
                </div>
                <Badge tone={STATUS_TONES[simResult.operating_status]}>
                  {humanize(simResult.operating_status)}
                </Badge>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 text-sm">
                <div className="rounded-md border bg-slate-50/70 p-3">
                  <p className="text-xs text-muted-foreground">Gross Electricity</p>
                  <p className="font-semibold text-slate-900 tabular">
                    {fmtEnergy(simResult.gross_electricity_kwh)}
                  </p>
                  <p className="text-[11px] text-muted-foreground tabular">
                    {fmtNumber(simResult.gross_electricity_kwh, 1)} kWh
                  </p>
                </div>

                <div className="rounded-md border bg-slate-50/70 p-3">
                  <p className="text-xs text-muted-foreground">Parasitic Loss</p>
                  <p className="font-semibold text-amber-700 tabular">
                    {fmtEnergy(simResult.parasitic_loss_kwh)}
                  </p>
                  <p className="text-[11px] text-muted-foreground tabular">
                    {fmtNumber(simResult.parasitic_loss_kwh, 1)} kWh
                  </p>
                </div>

                <div className="rounded-md border bg-slate-50/70 p-3">
                  <p className="text-xs text-muted-foreground">Net Electricity</p>
                  <p className="font-semibold text-emerald-700 tabular">
                    {fmtEnergy(simResult.net_electricity_kwh)}
                  </p>
                  <p className="text-[11px] text-muted-foreground tabular">
                    {fmtNumber(simResult.net_electricity_kwh, 1)} kWh
                  </p>
                </div>

                <div className="rounded-md border bg-slate-50/70 p-3">
                  <p className="text-xs text-muted-foreground">Rejected Heat</p>
                  <p className="font-semibold text-slate-700 tabular">
                    {fmtEnergy(simResult.rejected_heat_kwh)}
                  </p>
                  <p className="text-[11px] text-muted-foreground tabular">
                    {fmtNumber(simResult.rejected_heat_kwh, 1)} kWh
                  </p>
                </div>

                <div className="rounded-md border bg-slate-50/70 p-3">
                  <p className="text-xs text-muted-foreground">Effective Efficiency</p>
                  <p className="font-semibold text-teal-700 tabular">
                    {fmtPct(simResult.effective_efficiency_pct)}
                  </p>
                </div>
              </div>

              <div className="rounded-md border bg-white p-4">
                <p className="mb-1 text-sm font-semibold text-slate-900">
                  ORC Energy Breakdown (kWh)
                </p>
                <p className="mb-3 text-xs text-muted-foreground">
                  Distribution of simulated net electrical output, auxiliary parasitic losses, and condenser rejected heat
                </p>
                <div className="h-[240px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={breakdownData} margin={{ top: 18, right: 16, left: 16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="category" tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} />
                      <YAxis
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        tickLine={false}
                        axisLine={false}
                        unit=" kWh"
                      />
                      <Tooltip
                        formatter={(value: number) => [`${fmtNumber(value, 1)} kWh`, "Energy"]}
                        contentStyle={{
                          backgroundColor: "#ffffff",
                          borderColor: "#e2e8f0",
                          borderRadius: "0.5rem",
                          fontSize: "12px",
                        }}
                      />
                      <Bar dataKey="energy_kwh" name="Energy (kWh)" radius={[4, 4, 0, 0]}>
                        {breakdownData.map((entry) => (
                          <Cell key={entry.category} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
