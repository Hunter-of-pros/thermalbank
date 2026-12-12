import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Switch } from "@/components/ui/primitives";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { humanize } from "@/lib/utils";
import type { Factory, HeatSource, HeatSourceCreate, HeatSourceType } from "@/types";

const SOURCE_TYPES: HeatSourceType[] = [
  "kiln_exhaust",
  "furnace_offgas",
  "slag_cooling",
  "dryer_exhaust",
  "boiler_flue",
  "compressor_heat",
  "other",
];

interface HeatSourceFormProps {
  factories: Factory[];
  initialSource?: HeatSource | null;
  isSubmitting: boolean;
  submitError: string | null;
  onSubmit: (factoryId: string, payload: HeatSourceCreate) => Promise<void>;
  onCancel: () => void;
}

interface FormErrors {
  factoryId?: string;
  name?: string;
  thermal_power_kw?: string;
  recoverable_power_kw?: string;
  temperature_c?: string;
  min_recoverable_temp_c?: string;
  availability_factor?: string;
}

export function HeatSourceForm({
  factories,
  initialSource,
  isSubmitting,
  submitError,
  onSubmit,
  onCancel,
}: HeatSourceFormProps) {
  const isEdit = Boolean(initialSource);
  const [factoryId, setFactoryId] = React.useState(
    initialSource?.factory_id ?? factories[0]?.id ?? "",
  );
  const [name, setName] = React.useState(initialSource?.name ?? "");
  const [sourceType, setSourceType] = React.useState<HeatSourceType>(
    initialSource?.source_type ?? "kiln_exhaust",
  );
  const [thermalPowerKw, setThermalPowerKw] = React.useState(
    String(initialSource?.thermal_power_kw ?? 1000),
  );
  const [recoverablePowerKw, setRecoverablePowerKw] = React.useState(
    String(initialSource?.recoverable_power_kw ?? 700),
  );
  const [temperatureC, setTemperatureC] = React.useState(
    String(initialSource?.temperature_c ?? 250),
  );
  const [minRecoverableTempC, setMinRecoverableTempC] = React.useState(
    String(initialSource?.min_recoverable_temp_c ?? 120),
  );
  const [availabilityFactor, setAvailabilityFactor] = React.useState(
    String(initialSource?.availability_factor ?? 0.95),
  );
  const [isActive, setIsActive] = React.useState(initialSource?.is_active ?? true);
  const [errors, setErrors] = React.useState<FormErrors>({});

  const parseFinite = (raw: string): number | null => {
    if (raw.trim() === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  };

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (!factoryId) next.factoryId = "Please select a factory.";
    const trimmed = name.trim();
    if (trimmed.length < 1 || trimmed.length > 120) {
      next.name = "Name must be between 1 and 120 characters.";
    }
    const tp = parseFinite(thermalPowerKw);
    const rp = parseFinite(recoverablePowerKw);
    const temp = parseFinite(temperatureC);
    const minTemp = parseFinite(minRecoverableTempC);
    const avail = parseFinite(availabilityFactor);

    if (tp === null || tp <= 0) {
      next.thermal_power_kw = "Thermal power is required and must be greater than 0 kW.";
    }
    if (rp === null || rp < 0) {
      next.recoverable_power_kw = "Recoverable power is required and must be 0 kW or greater.";
    } else if (tp !== null && rp > tp) {
      next.recoverable_power_kw = "Recoverable power cannot exceed thermal power.";
    }
    if (temp === null || temp <= 0 || temp > 2000) {
      next.temperature_c = "Temperature is required and must be > 0 and ≤ 2000 °C.";
    }
    if (minTemp === null || minTemp < 0 || minTemp > 1999) {
      next.min_recoverable_temp_c = "Min recoverable temperature is required (0–1999 °C).";
    } else if (temp !== null && minTemp >= temp) {
      next.min_recoverable_temp_c = "Min recoverable temperature must be lower than source temperature.";
    }
    if (avail === null || avail < 0 || avail > 1) {
      next.availability_factor = "Availability factor is required and must be between 0.0 and 1.0.";
    }
    return next;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    await onSubmit(factoryId, {
      name: name.trim(),
      source_type: sourceType,
      thermal_power_kw: Number(thermalPowerKw),
      recoverable_power_kw: Number(recoverablePowerKw),
      temperature_c: Number(temperatureC),
      min_recoverable_temp_c: Number(minRecoverableTempC),
      availability_factor: Number(availabilityFactor),
      is_active: isActive,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {submitError && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {submitError}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Heat Source Details</CardTitle>
          <CardDescription>Identification, factory association, and source classification</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Associated Factory *</Label>
            <Select value={factoryId} onValueChange={setFactoryId} disabled={isEdit}>
              <SelectTrigger>
                <SelectValue placeholder="Select factory" />
              </SelectTrigger>
              <SelectContent>
                {factories.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.factoryId && <p className="text-xs text-rose-600">{errors.factoryId}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="hs-name">Heat Source Name *</Label>
            <Input
              id="hs-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Cement Kiln Preheater Exhaust"
              aria-invalid={Boolean(errors.name)}
            />
            {errors.name && <p className="text-xs text-rose-600">{errors.name}</p>}
          </div>

          <div className="space-y-1.5">
            <Label>Source Type *</Label>
            <Select value={sourceType} onValueChange={(v) => setSourceType(v as HeatSourceType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SOURCE_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {humanize(t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between rounded-md border bg-slate-50/70 px-3 py-2.5 sm:col-span-2">
            <div>
              <p className="text-sm font-medium text-slate-900">Active Heat Source</p>
              <p className="text-xs text-muted-foreground">
                Inactive sources are excluded from heat matching and simulations
              </p>
            </div>
            <Switch checked={isActive} onCheckedChange={setIsActive} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Thermal Parameters</CardTitle>
          <CardDescription>Power capacity, temperature bounds, and availability</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="hs-thermal">Thermal Power (kW) *</Label>
            <Input
              id="hs-thermal"
              type="number"
              step="any"
              value={thermalPowerKw}
              onChange={(e) => setThermalPowerKw(e.target.value)}
              aria-invalid={Boolean(errors.thermal_power_kw)}
            />
            {errors.thermal_power_kw && (
              <p className="text-xs text-rose-600">{errors.thermal_power_kw}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="hs-rec">Recoverable Power (kW) *</Label>
            <Input
              id="hs-rec"
              type="number"
              step="any"
              value={recoverablePowerKw}
              onChange={(e) => setRecoverablePowerKw(e.target.value)}
              aria-invalid={Boolean(errors.recoverable_power_kw)}
            />
            {errors.recoverable_power_kw && (
              <p className="text-xs text-rose-600">{errors.recoverable_power_kw}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="hs-temp">Temperature (°C) *</Label>
            <Input
              id="hs-temp"
              type="number"
              step="any"
              value={temperatureC}
              onChange={(e) => setTemperatureC(e.target.value)}
              aria-invalid={Boolean(errors.temperature_c)}
            />
            {errors.temperature_c && (
              <p className="text-xs text-rose-600">{errors.temperature_c}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="hs-min-temp">Min Recoverable Temp (°C) *</Label>
            <Input
              id="hs-min-temp"
              type="number"
              step="any"
              value={minRecoverableTempC}
              onChange={(e) => setMinRecoverableTempC(e.target.value)}
              aria-invalid={Boolean(errors.min_recoverable_temp_c)}
            />
            {errors.min_recoverable_temp_c && (
              <p className="text-xs text-rose-600">{errors.min_recoverable_temp_c}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="hs-avail">Availability Factor (0–1) *</Label>
            <Input
              id="hs-avail"
              type="number"
              step="0.01"
              min={0}
              max={1}
              value={availabilityFactor}
              onChange={(e) => setAvailabilityFactor(e.target.value)}
              aria-invalid={Boolean(errors.availability_factor)}
            />
            {errors.availability_factor && (
              <p className="text-xs text-rose-600">{errors.availability_factor}</p>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : isEdit ? "Save Changes" : "Create Heat Source"}
        </Button>
      </div>
    </form>
  );
}
