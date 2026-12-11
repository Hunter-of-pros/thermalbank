import { BatteryCharging, Flame, Gauge, Play, Thermometer, Zap } from "lucide-react";
import * as React from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { KpiCard } from "@/components/common/KpiCard";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/StateViews";
import { StorageConfigForm } from "@/components/forms/StorageConfigForm";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/primitives";
import { useApi } from "@/hooks/useApi";
import { fmtDateTime, fmtEnergy, fmtPct, fmtPower, fmtTemp } from "@/lib/format";
import { api, isMockMode } from "@/services";
import type { StorageConfigurationUpdate, StorageSimulateResult } from "@/types";

const LazyThermalStorageViewport = React.lazy(
  () => import("@/components/twin/ThermalStorageViewport"),
);

export function ThermalStoragePage() {
  const { data: config, isLoading, error, refetch } = useApi(() => api.getStorage(), []);
  const [isSaving, setIsSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = React.useState<string | null>(null);

  // Standalone storage simulation state
  const [timestepHours, setTimestepHours] = React.useState("1");
  const [chargeProfile, setChargeProfile] = React.useState("1500, 1500, 1000, 0, 0, 0");
  const [dischargeProfile, setDischargeProfile] = React.useState("0, 0, 0, 1200, 1200, 800");
  const [isSimulating, setIsSimulating] = React.useState(false);
  const [simError, setSimError] = React.useState<string | null>(null);
  const [simResult, setSimResult] = React.useState<StorageSimulateResult | null>(null);

  const handleUpdateConfig = async (payload: StorageConfigurationUpdate) => {
    if (isSaving) return;
    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(null);
    try {
      await api.updateStorageConfig(payload);
      setSaveSuccess("Storage configuration updated.");
      refetch();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to update storage configuration.");
    } finally {
      setIsSaving(false);
    }
  };

  const parseProfile = (raw: string): number[] | null => {
    const parts = raw.split(",").map((s) => s.trim());
    if (parts.length === 0 || parts.some((p) => p === "")) return null;
    const nums = parts.map(Number);
    if (nums.some((n) => !Number.isFinite(n) || n < 0)) return null;
    return nums;
  };

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSimulating) return;
    const ts = Number(timestepHours);
    if (timestepHours.trim() === "" || !Number.isFinite(ts) || ts <= 0 || ts > 24) {
      setSimError("Timestep hours must be > 0 and <= 24.");
      return;
    }
    const charge = parseProfile(chargeProfile);
    const discharge = parseProfile(dischargeProfile);
    if (!charge || charge.length < 1) {
      setSimError("Charge profile must be comma-separated non-negative numbers.");
      return;
    }
    if (!discharge || discharge.length < 1) {
      setSimError("Discharge profile must be comma-separated non-negative numbers.");
      return;
    }

    setIsSimulating(true);
    setSimError(null);
    try {
      const res = await api.simulateStorage({
        timestep_hours: ts,
        charge_power_profile_kw: charge,
        discharge_power_profile_kw: discharge,
      });
      setSimResult(res);
    } catch (err) {
      setSimError(err instanceof Error ? err.message : "Storage simulation failed.");
    } finally {
      setIsSimulating(false);
    }
  };

  if (isLoading) return <LoadingState rows={4} />;
  if (error || !config) {
    return <ErrorState message={error ?? "Unable to load storage configuration."} onRetry={refetch} />;
  }

  const maxLen = simResult
    ? Math.max(simResult.soc_series_pct.length, simResult.energy_series_kwh.length)
    : 0;
  const chartData = Array.from({ length: maxLen }, (_, idx) => ({
    step: `T${idx + 1}`,
    soc_pct: simResult?.soc_series_pct[idx] ?? null,
    energy_kwh: simResult?.energy_series_kwh[idx] ?? null,
  }));

  return (
    <div className="space-y-8">
      <section className="border-b border-[#dcd6c8] pb-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <div className="flex items-center gap-2">
              {isMockMode && <Badge tone="amber">Mock Storage</Badge>}
              <span className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#0f766e]">
                Central Thermal Bank · Updated {fmtDateTime(config.updated_at)}
              </span>
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#1c1f24] sm:text-4xl">
              STORE THE HEAT.
              <br />
              <span className="text-[#0284c7]">USE IT WHEN IT MATTERS.</span>
            </h1>
            <p className="text-sm text-slate-600">
              {config.name} — Inspect the 3D insulated thermal vessel, configure SoC bounds, and simulate charge/discharge profiles.
            </p>
          </div>
        </div>
      </section>

      <React.Suspense
        fallback={
          <div className="flex h-[430px] items-center justify-center rounded-lg border border-[#d5cfc2] bg-[#1c1f24] font-mono-tech text-xs text-slate-300">
            Loading 3D Thermal Storage Installation...
          </div>
        }
      >
        <LazyThermalStorageViewport config={config} simResult={simResult} />
      </React.Suspense>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <KpiCard label="Storage Capacity" value={fmtEnergy(config.capacity_kwh)} icon={BatteryCharging} tone="teal" />
        <KpiCard label="Initial Stored Energy" value={fmtEnergy(config.initial_energy_kwh)} icon={Flame} tone="green" />
        <KpiCard label="Operating Temperature" value={fmtTemp(config.operating_temp_c)} icon={Thermometer} tone="teal" />
        <KpiCard label="Max Charge Power" value={fmtPower(config.max_charge_power_kw)} icon={Zap} tone="green" />
        <KpiCard label="Max Discharge Power" value={fmtPower(config.max_discharge_power_kw)} icon={Zap} tone="teal" />
        <KpiCard
          label="Charge / Discharge Efficiency"
          value={`${fmtPct(config.charge_efficiency_pct)} / ${fmtPct(config.discharge_efficiency_pct)}`}
          icon={Gauge}
          tone="green"
        />
      </div>

      <StorageConfigForm
        config={config}
        isSubmitting={isSaving}
        submitError={saveError}
        submitSuccess={saveSuccess}
        onSubmit={handleUpdateConfig}
      />

      <Card>
        <CardHeader>
          <CardTitle>Standalone Storage Simulation</CardTitle>
          <CardDescription>
            Simulate charge and discharge power profiles (kW) against the configured thermal bank
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSimulate} className="grid gap-4 sm:grid-cols-4 sm:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="st-ts">Timestep (hours)</Label>
              <Input
                id="st-ts"
                type="number"
                step="any"
                value={timestepHours}
                onChange={(e) => setTimestepHours(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-cp">Charge Profile (kW, comma-separated)</Label>
              <Input
                id="st-cp"
                value={chargeProfile}
                onChange={(e) => setChargeProfile(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-dp">Discharge Profile (kW, comma-separated)</Label>
              <Input
                id="st-dp"
                value={dischargeProfile}
                onChange={(e) => setDischargeProfile(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={isSimulating}>
              <Play className="h-4 w-4" />
              {isSimulating ? "Simulating..." : "Simulate Storage"}
            </Button>
          </form>

          {simError && <ErrorState message={simError} />}

          {simResult && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-4 text-sm">
                <div className="rounded-md border bg-slate-50/70 p-3">
                  <p className="text-xs text-muted-foreground">Final Fill</p>
                  <p className="font-semibold text-teal-700 tabular">{fmtPct(simResult.summary.fill_pct)}</p>
                </div>
                <div className="rounded-md border bg-slate-50/70 p-3">
                  <p className="text-xs text-muted-foreground">Charged</p>
                  <p className="font-semibold tabular">{fmtEnergy(simResult.summary.total_charged_kwh)}</p>
                </div>
                <div className="rounded-md border bg-slate-50/70 p-3">
                  <p className="text-xs text-muted-foreground">Discharged</p>
                  <p className="font-semibold tabular">{fmtEnergy(simResult.summary.total_discharged_kwh)}</p>
                </div>
                <div className="rounded-md border bg-slate-50/70 p-3">
                  <p className="text-xs text-muted-foreground">Losses</p>
                  <p className="font-semibold tabular">{fmtEnergy(simResult.summary.total_losses_kwh)}</p>
                </div>
              </div>

              {chartData.length === 0 ? (
                <EmptyState title="No series data" description="Simulation returned empty SoC/energy arrays." />
              ) : (
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="step" tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} />
                      <YAxis yAxisId="left" tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} unit="%" />
                      <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Line yAxisId="left" type="monotone" dataKey="soc_pct" name="State of Charge (%)" stroke="#0d9488" strokeWidth={2} dot={false} />
                      <Line yAxisId="right" type="monotone" dataKey="energy_kwh" name="Stored Energy (kWh)" stroke="#10b981" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
