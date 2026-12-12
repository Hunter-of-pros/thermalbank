import samplePark from "@shared/sample-data/industrial-park.json";
import { Play } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { humanize } from "@/lib/utils";
import type {
  Factory,
  HeatAllocation,
  OptimizationMode,
  SimulationRequest,
  SimulationSettings,
} from "@/types";

const DEFAULT_REQUEST = samplePark.default_simulation_request as {
  scenario_name: string;
  settings: SimulationSettings;
};

const OPTIMIZATION_MODES: OptimizationMode[] = [
  "rule_based",
  "cost_minimization",
  "co2_minimization",
  "exergy_maximization",
];

interface SimulationFormProps {
  factories: Factory[];
  aiAllocations: HeatAllocation[] | null;
  isSubmitting: boolean;
  submitError: string | null;
  onSubmit: (payload: SimulationRequest) => Promise<void>;
}

type FormErrors = Partial<Record<keyof SimulationSettings | "scenario_name", string>>;

export function SimulationForm({
  factories,
  aiAllocations,
  isSubmitting,
  submitError,
  onSubmit,
}: SimulationFormProps) {
  const [scenarioName, setScenarioName] = React.useState(DEFAULT_REQUEST.scenario_name);
  const [selectedFactoryIds, setSelectedFactoryIds] = React.useState<string[]>([]);
  const [durationHours, setDurationHours] = React.useState(String(DEFAULT_REQUEST.settings.duration_hours));
  const [timestepHours, setTimestepHours] = React.useState(String(DEFAULT_REQUEST.settings.timestep_hours));
  const [ambientTempC, setAmbientTempC] = React.useState(String(DEFAULT_REQUEST.settings.ambient_temp_c));
  const [internalPriorityPct, setInternalPriorityPct] = React.useState(
    String(DEFAULT_REQUEST.settings.internal_reuse_priority_pct),
  );
  const [pipeLossPct, setPipeLossPct] = React.useState(
    String(DEFAULT_REQUEST.settings.pipe_loss_per_100m_pct),
  );
  const [minTempApproachC, setMinTempApproachC] = React.useState(
    String(DEFAULT_REQUEST.settings.min_temp_approach_c),
  );
  const [elecPrice, setElecPrice] = React.useState(
    String(DEFAULT_REQUEST.settings.electricity_price_usd_per_kwh),
  );
  const [fuelPrice, setFuelPrice] = React.useState(
    String(DEFAULT_REQUEST.settings.fuel_price_usd_per_kwh_thermal),
  );
  const [co2Thermal, setCo2Thermal] = React.useState(
    String(DEFAULT_REQUEST.settings.co2_emission_factor_kg_per_kwh_thermal),
  );
  const [co2Electric, setCo2Electric] = React.useState(
    String(DEFAULT_REQUEST.settings.co2_emission_factor_kg_per_kwh_electric),
  );
  const [optMode, setOptMode] = React.useState<OptimizationMode>(
    aiAllocations && aiAllocations.length > 0
      ? "cost_minimization"
      : DEFAULT_REQUEST.settings.optimization_mode,
  );
  const [errors, setErrors] = React.useState<FormErrors>({});

  const parseFinite = (raw: string): number | null => {
    if (raw.trim() === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  };

  const toggleFactory = (id: string) => {
    setSelectedFactoryIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    const trimmed = scenarioName.trim();
    if (trimmed.length < 1 || trimmed.length > 120) {
      next.scenario_name = "Scenario name must be between 1 and 120 characters.";
    }
    const dur = parseFinite(durationHours);
    const ts = parseFinite(timestepHours);
    const amb = parseFinite(ambientTempC);
    const prio = parseFinite(internalPriorityPct);
    const loss = parseFinite(pipeLossPct);
    const app = parseFinite(minTempApproachC);
    const ep = parseFinite(elecPrice);
    const fp = parseFinite(fuelPrice);
    const ct = parseFinite(co2Thermal);
    const ce = parseFinite(co2Electric);

    if (dur === null || dur <= 0 || dur > 8760) next.duration_hours = "Must be > 0 and <= 8760 h.";
    if (ts === null || ts <= 0 || ts > 24) next.timestep_hours = "Must be > 0 and <= 24 h.";
    if (amb === null || amb < -50 || amb > 60) next.ambient_temp_c = "Must be between -50 and 60 °C.";
    if (prio === null || prio < 0 || prio > 100) next.internal_reuse_priority_pct = "Must be 0–100%.";
    if (loss === null || loss < 0 || loss > 25) next.pipe_loss_per_100m_pct = "Must be 0–25%.";
    if (app === null || app < 1 || app > 100) next.min_temp_approach_c = "Must be 1–100 °C.";
    if (ep === null || ep < 0) next.electricity_price_usd_per_kwh = "Must be >= 0.";
    if (fp === null || fp < 0) next.fuel_price_usd_per_kwh_thermal = "Must be >= 0.";
    if (ct === null || ct < 0) next.co2_emission_factor_kg_per_kwh_thermal = "Must be >= 0.";
    if (ce === null || ce < 0) next.co2_emission_factor_kg_per_kwh_electric = "Must be >= 0.";
    return next;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    await onSubmit({
      scenario_name: scenarioName.trim(),
      factory_ids: selectedFactoryIds.length > 0 ? selectedFactoryIds : null,
      settings: {
        duration_hours: Number(durationHours),
        timestep_hours: Number(timestepHours),
        ambient_temp_c: Number(ambientTempC),
        internal_reuse_priority_pct: Number(internalPriorityPct),
        pipe_loss_per_100m_pct: Number(pipeLossPct),
        min_temp_approach_c: Number(minTempApproachC),
        electricity_price_usd_per_kwh: Number(elecPrice),
        fuel_price_usd_per_kwh_thermal: Number(fuelPrice),
        co2_emission_factor_kg_per_kwh_thermal: Number(co2Thermal),
        co2_emission_factor_kg_per_kwh_electric: Number(co2Electric),
        optimization_mode: optMode,
      },
      ai_allocations: aiAllocations && aiAllocations.length > 0 ? aiAllocations : null,
      include_visualization: true,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {submitError && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {submitError}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Simulation Configuration</CardTitle>
          <CardDescription>
            Configure thermodynamic parameters, pricing, and emission factors
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sim-name">Scenario Name *</Label>
              <Input
                id="sim-name"
                value={scenarioName}
                onChange={(e) => setScenarioName(e.target.value)}
                aria-invalid={Boolean(errors.scenario_name)}
              />
              {errors.scenario_name && (
                <p className="text-xs text-rose-600">{errors.scenario_name}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Optimization Mode *</Label>
              <Select value={optMode} onValueChange={(v) => setOptMode(v as OptimizationMode)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OPTIMIZATION_MODES.map((m) => (
                    <SelectItem key={m} value={m}>
                      {humanize(m)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {factories.length > 0 && (
            <div className="space-y-1.5">
              <Label>Factories Included (leave all unchecked for entire park)</Label>
              <div className="flex flex-wrap gap-2">
                {factories.map((f) => {
                  const checked = selectedFactoryIds.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => toggleFactory(f.id)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                        checked
                          ? "border-teal-600 bg-teal-50 text-teal-800"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {f.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1.5">
              <Label htmlFor="s-dur">Duration (h)</Label>
              <Input id="s-dur" type="number" step="any" value={durationHours} onChange={(e) => setDurationHours(e.target.value)} />
              {errors.duration_hours && <p className="text-xs text-rose-600">{errors.duration_hours}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-ts">Timestep (h)</Label>
              <Input id="s-ts" type="number" step="any" value={timestepHours} onChange={(e) => setTimestepHours(e.target.value)} />
              {errors.timestep_hours && <p className="text-xs text-rose-600">{errors.timestep_hours}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-amb">Ambient Temp (°C)</Label>
              <Input id="s-amb" type="number" step="any" value={ambientTempC} onChange={(e) => setAmbientTempC(e.target.value)} />
              {errors.ambient_temp_c && <p className="text-xs text-rose-600">{errors.ambient_temp_c}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-prio">Internal Reuse (%)</Label>
              <Input id="s-prio" type="number" step="any" value={internalPriorityPct} onChange={(e) => setInternalPriorityPct(e.target.value)} />
              {errors.internal_reuse_priority_pct && <p className="text-xs text-rose-600">{errors.internal_reuse_priority_pct}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-loss">Pipe Loss / 100m (%)</Label>
              <Input id="s-loss" type="number" step="any" value={pipeLossPct} onChange={(e) => setPipeLossPct(e.target.value)} />
              {errors.pipe_loss_per_100m_pct && <p className="text-xs text-rose-600">{errors.pipe_loss_per_100m_pct}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-app">Min Approach (°C)</Label>
              <Input id="s-app" type="number" step="any" value={minTempApproachC} onChange={(e) => setMinTempApproachC(e.target.value)} />
              {errors.min_temp_approach_c && <p className="text-xs text-rose-600">{errors.min_temp_approach_c}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-ep">Elec Price ($/kWh)</Label>
              <Input id="s-ep" type="number" step="any" value={elecPrice} onChange={(e) => setElecPrice(e.target.value)} />
              {errors.electricity_price_usd_per_kwh && <p className="text-xs text-rose-600">{errors.electricity_price_usd_per_kwh}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-fp">Fuel Price ($/kWh)</Label>
              <Input id="s-fp" type="number" step="any" value={fuelPrice} onChange={(e) => setFuelPrice(e.target.value)} />
              {errors.fuel_price_usd_per_kwh_thermal && <p className="text-xs text-rose-600">{errors.fuel_price_usd_per_kwh_thermal}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-ct">CO₂ Thermal (kg/kWh)</Label>
              <Input id="s-ct" type="number" step="any" value={co2Thermal} onChange={(e) => setCo2Thermal(e.target.value)} />
              {errors.co2_emission_factor_kg_per_kwh_thermal && <p className="text-xs text-rose-600">{errors.co2_emission_factor_kg_per_kwh_thermal}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="s-ce">CO₂ Elec (kg/kWh)</Label>
              <Input id="s-ce" type="number" step="any" value={co2Electric} onChange={(e) => setCo2Electric(e.target.value)} />
              {errors.co2_emission_factor_kg_per_kwh_electric && <p className="text-xs text-rose-600">{errors.co2_emission_factor_kg_per_kwh_electric}</p>}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={isSubmitting}>
              <Play className="h-4 w-4" />
              {isSubmitting ? "Running Simulation..." : "Run Simulation"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
