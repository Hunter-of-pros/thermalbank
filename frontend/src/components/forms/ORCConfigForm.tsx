import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Switch } from "@/components/ui/primitives";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ORCConfiguration, ORCConfigurationUpdate, ORCWorkingFluid } from "@/types";

export const WORKING_FLUID_LABELS: Record<ORCWorkingFluid, string> = {
  r245fa: "R245fa",
  r1233zd: "R1233zd",
  pentane: "Pentane",
  toluene: "Toluene",
  cyclopentane: "Cyclopentane",
};

const WORKING_FLUIDS: ORCWorkingFluid[] = [
  "r245fa",
  "r1233zd",
  "pentane",
  "toluene",
  "cyclopentane",
];

interface ORCConfigFormProps {
  config: ORCConfiguration;
  isSubmitting: boolean;
  submitError: string | null;
  submitSuccess: string | null;
  onSubmit: (payload: ORCConfigurationUpdate) => Promise<void>;
}

type FormErrors = Partial<Record<keyof ORCConfigurationUpdate, string>>;

export function ORCConfigForm({
  config,
  isSubmitting,
  submitError,
  submitSuccess,
  onSubmit,
}: ORCConfigFormProps) {
  const [name, setName] = React.useState(config.name);
  const [workingFluid, setWorkingFluid] = React.useState<ORCWorkingFluid>(config.working_fluid);
  const [minInputTempC, setMinInputTempC] = React.useState(String(config.min_input_temp_c));
  const [nominalInputTempC, setNominalInputTempC] = React.useState(
    String(config.nominal_input_temp_c),
  );
  const [minThermalKw, setMinThermalKw] = React.useState(String(config.min_thermal_input_kw));
  const [maxThermalKw, setMaxThermalKw] = React.useState(String(config.max_thermal_input_kw));
  const [electricalEffPct, setElectricalEffPct] = React.useState(
    String(config.electrical_efficiency_pct),
  );
  const [parasiticLoadPct, setParasiticLoadPct] = React.useState(
    String(config.parasitic_load_pct),
  );
  const [isEnabled, setIsEnabled] = React.useState(config.is_enabled);
  const [errors, setErrors] = React.useState<FormErrors>({});

  React.useEffect(() => {
    setName(config.name);
    setWorkingFluid(config.working_fluid);
    setMinInputTempC(String(config.min_input_temp_c));
    setNominalInputTempC(String(config.nominal_input_temp_c));
    setMinThermalKw(String(config.min_thermal_input_kw));
    setMaxThermalKw(String(config.max_thermal_input_kw));
    setElectricalEffPct(String(config.electrical_efficiency_pct));
    setParasiticLoadPct(String(config.parasitic_load_pct));
    setIsEnabled(config.is_enabled);
  }, [config]);

  const parseFinite = (raw: string): number | null => {
    if (raw.trim() === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  };

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    const trimmed = name.trim();
    if (trimmed.length < 1 || trimmed.length > 120) {
      next.name = "Name must be between 1 and 120 characters.";
    }

    const minTemp = parseFinite(minInputTempC);
    const nomTemp = parseFinite(nominalInputTempC);
    const minKw = parseFinite(minThermalKw);
    const maxKw = parseFinite(maxThermalKw);
    const eff = parseFinite(electricalEffPct);
    const par = parseFinite(parasiticLoadPct);

    if (minTemp === null || minTemp <= 50 || minTemp > 600) {
      next.min_input_temp_c = "Must be > 50 and <= 600 °C.";
    }
    if (nomTemp === null || nomTemp <= 60 || nomTemp > 800) {
      next.nominal_input_temp_c = "Must be > 60 and <= 800 °C.";
    } else if (minTemp !== null && nomTemp < minTemp) {
      next.nominal_input_temp_c = "Nominal temp must be >= min input temp.";
    }

    if (minKw === null || minKw <= 0) {
      next.min_thermal_input_kw = "Must be > 0 kW.";
    }
    if (maxKw === null || maxKw <= 0) {
      next.max_thermal_input_kw = "Must be > 0 kW.";
    } else if (minKw !== null && maxKw < minKw) {
      next.max_thermal_input_kw = "Max thermal input must be >= min thermal input.";
    }

    if (eff === null || eff <= 0 || eff > 45) {
      next.electrical_efficiency_pct = "Must be > 0 and <= 45%.";
    }
    if (par === null || par < 0 || par > 30) {
      next.parasitic_load_pct = "Must be between 0 and 30%.";
    }

    return next;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    await onSubmit({
      name: name.trim(),
      working_fluid: workingFluid,
      min_input_temp_c: Number(minInputTempC),
      nominal_input_temp_c: Number(nominalInputTempC),
      min_thermal_input_kw: Number(minThermalKw),
      max_thermal_input_kw: Number(maxThermalKw),
      electrical_efficiency_pct: Number(electricalEffPct),
      parasitic_load_pct: Number(parasiticLoadPct),
      is_enabled: isEnabled,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {submitError && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {submitError}
        </div>
      )}
      {submitSuccess && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {submitSuccess}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>ORC Unit Configuration</CardTitle>
          <CardDescription>
            Configure Organic Rankine Cycle working fluid, thermal input limits, and conversion efficiency
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="orc-name">ORC Unit Name *</Label>
              <Input
                id="orc-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={Boolean(errors.name)}
              />
              {errors.name && <p className="text-xs text-rose-600">{errors.name}</p>}
            </div>

            <div className="space-y-1.5">
              <Label>Working Fluid *</Label>
              <Select
                value={workingFluid}
                onValueChange={(v) => setWorkingFluid(v as ORCWorkingFluid)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WORKING_FLUIDS.map((wf) => (
                    <SelectItem key={wf} value={wf}>
                      {WORKING_FLUID_LABELS[wf]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="orc-min-temp">Min Input Temp (°C) *</Label>
              <Input
                id="orc-min-temp"
                type="number"
                step="any"
                value={minInputTempC}
                onChange={(e) => setMinInputTempC(e.target.value)}
                aria-invalid={Boolean(errors.min_input_temp_c)}
              />
              {errors.min_input_temp_c && (
                <p className="text-xs text-rose-600">{errors.min_input_temp_c}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="orc-nom-temp">Nominal Input Temp (°C) *</Label>
              <Input
                id="orc-nom-temp"
                type="number"
                step="any"
                value={nominalInputTempC}
                onChange={(e) => setNominalInputTempC(e.target.value)}
                aria-invalid={Boolean(errors.nominal_input_temp_c)}
              />
              {errors.nominal_input_temp_c && (
                <p className="text-xs text-rose-600">{errors.nominal_input_temp_c}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="orc-min-kw">Min Thermal Input (kW) *</Label>
              <Input
                id="orc-min-kw"
                type="number"
                step="any"
                value={minThermalKw}
                onChange={(e) => setMinThermalKw(e.target.value)}
                aria-invalid={Boolean(errors.min_thermal_input_kw)}
              />
              {errors.min_thermal_input_kw && (
                <p className="text-xs text-rose-600">{errors.min_thermal_input_kw}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="orc-max-kw">Max Thermal Input (kW) *</Label>
              <Input
                id="orc-max-kw"
                type="number"
                step="any"
                value={maxThermalKw}
                onChange={(e) => setMaxThermalKw(e.target.value)}
                aria-invalid={Boolean(errors.max_thermal_input_kw)}
              />
              {errors.max_thermal_input_kw && (
                <p className="text-xs text-rose-600">{errors.max_thermal_input_kw}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="orc-eff">Electrical Efficiency (%) *</Label>
              <Input
                id="orc-eff"
                type="number"
                step="any"
                value={electricalEffPct}
                onChange={(e) => setElectricalEffPct(e.target.value)}
                aria-invalid={Boolean(errors.electrical_efficiency_pct)}
              />
              {errors.electrical_efficiency_pct && (
                <p className="text-xs text-rose-600">{errors.electrical_efficiency_pct}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="orc-par">Parasitic Load (%) *</Label>
              <Input
                id="orc-par"
                type="number"
                step="any"
                value={parasiticLoadPct}
                onChange={(e) => setParasiticLoadPct(e.target.value)}
                aria-invalid={Boolean(errors.parasitic_load_pct)}
              />
              {errors.parasitic_load_pct && (
                <p className="text-xs text-rose-600">{errors.parasitic_load_pct}</p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-md border bg-slate-50/70 px-3 py-2.5">
            <div>
              <p className="text-sm font-medium text-slate-900">ORC Unit Enabled in Configuration</p>
              <p className="text-xs text-muted-foreground">
                Controls whether the ORC unit is available during simulations (does not indicate active live generation)
              </p>
            </div>
            <Switch checked={isEnabled} onCheckedChange={setIsEnabled} />
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save Configuration"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
