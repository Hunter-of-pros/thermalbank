import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Switch } from "@/components/ui/primitives";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { humanize } from "@/lib/utils";
import type { Factory, HeatDemand, HeatDemandCreate, HeatProcessType } from "@/types";

const PROCESS_TYPES: HeatProcessType[] = [
  "dyeing",
  "drying",
  "steam_generation",
  "pasteurization",
  "sterilization",
  "preheating",
  "space_heating",
  "other",
];

interface HeatDemandFormProps {
  factories: Factory[];
  initialDemand?: HeatDemand | null;
  isSubmitting: boolean;
  submitError: string | null;
  onSubmit: (factoryId: string, payload: HeatDemandCreate) => Promise<void>;
  onCancel: () => void;
}

interface FormErrors {
  factoryId?: string;
  name?: string;
  required_power_kw?: string;
  required_temperature_c?: string;
  max_temperature_c?: string;
  priority?: string;
}

export function HeatDemandForm({
  factories,
  initialDemand,
  isSubmitting,
  submitError,
  onSubmit,
  onCancel,
}: HeatDemandFormProps) {
  const isEdit = Boolean(initialDemand);
  const [factoryId, setFactoryId] = React.useState(
    initialDemand?.factory_id ?? factories[0]?.id ?? "",
  );
  const [name, setName] = React.useState(initialDemand?.name ?? "");
  const [processType, setProcessType] = React.useState<HeatProcessType>(
    initialDemand?.process_type ?? "preheating",
  );
  const [requiredPowerKw, setRequiredPowerKw] = React.useState(
    String(initialDemand?.required_power_kw ?? 1000),
  );
  const [requiredTempC, setRequiredTempC] = React.useState(
    String(initialDemand?.required_temperature_c ?? 140),
  );
  const [maxTempC, setMaxTempC] = React.useState(
    initialDemand?.max_temperature_c != null ? String(initialDemand.max_temperature_c) : "",
  );
  const [priority, setPriority] = React.useState(String(initialDemand?.priority ?? 3));
  const [flexible, setFlexible] = React.useState(initialDemand?.flexible ?? true);
  const [isActive, setIsActive] = React.useState(initialDemand?.is_active ?? true);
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

    const power = parseFinite(requiredPowerKw);
    const reqTemp = parseFinite(requiredTempC);
    const prio = parseFinite(priority);

    if (power === null || power <= 0) {
      next.required_power_kw = "Required power is required and must be greater than 0 kW.";
    }
    if (reqTemp === null || reqTemp <= 0 || reqTemp > 1500) {
      next.required_temperature_c = "Required temperature is required and must be > 0 and <= 1500 °C.";
    }
    if (maxTempC.trim() !== "") {
      const maxT = parseFinite(maxTempC);
      if (maxT === null || maxT <= 0 || maxT > 2000) {
        next.max_temperature_c = "Max temperature must be > 0 and <= 2000 °C.";
      } else if (reqTemp !== null && maxT < reqTemp) {
        next.max_temperature_c = "Max temperature must be >= required temperature.";
      }
    }
    if (prio === null || !Number.isInteger(prio) || prio < 1 || prio > 5) {
      next.priority = "Priority must be an integer between 1 and 5.";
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
      process_type: processType,
      required_power_kw: Number(requiredPowerKw),
      required_temperature_c: Number(requiredTempC),
      max_temperature_c: maxTempC.trim() ? Number(maxTempC) : null,
      priority: Number(priority),
      flexible,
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
          <CardTitle>Heat Demand Details</CardTitle>
          <CardDescription>Identification, factory association, and process type</CardDescription>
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
            <Label htmlFor="hd-name">Demand Name *</Label>
            <Input
              id="hd-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Jet Dyeing Vat Heating"
              aria-invalid={Boolean(errors.name)}
            />
            {errors.name && <p className="text-xs text-rose-600">{errors.name}</p>}
          </div>

          <div className="space-y-1.5">
            <Label>Process Type *</Label>
            <Select value={processType} onValueChange={(v) => setProcessType(v as HeatProcessType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PROCESS_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {humanize(t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between rounded-md border bg-slate-50/70 px-3 py-2.5">
            <div>
              <p className="text-sm font-medium text-slate-900">Flexible Load</p>
              <p className="text-xs text-muted-foreground">Can shift timing or accept partial supply</p>
            </div>
            <Switch checked={flexible} onCheckedChange={setFlexible} />
          </div>

          <div className="flex items-center justify-between rounded-md border bg-slate-50/70 px-3 py-2.5">
            <div>
              <p className="text-sm font-medium text-slate-900">Active Demand</p>
              <p className="text-xs text-muted-foreground">Included in matching and simulations</p>
            </div>
            <Switch checked={isActive} onCheckedChange={setIsActive} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Thermal Requirements</CardTitle>
          <CardDescription>Power, temperature bounds, and dispatch priority</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="hd-power">Required Power (kW) *</Label>
            <Input
              id="hd-power"
              type="number"
              step="any"
              value={requiredPowerKw}
              onChange={(e) => setRequiredPowerKw(e.target.value)}
              aria-invalid={Boolean(errors.required_power_kw)}
            />
            {errors.required_power_kw && (
              <p className="text-xs text-rose-600">{errors.required_power_kw}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="hd-req-temp">Required Temp (°C) *</Label>
            <Input
              id="hd-req-temp"
              type="number"
              step="any"
              value={requiredTempC}
              onChange={(e) => setRequiredTempC(e.target.value)}
              aria-invalid={Boolean(errors.required_temperature_c)}
            />
            {errors.required_temperature_c && (
              <p className="text-xs text-rose-600">{errors.required_temperature_c}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="hd-max-temp">Max Temp (°C, optional)</Label>
            <Input
              id="hd-max-temp"
              type="number"
              step="any"
              value={maxTempC}
              onChange={(e) => setMaxTempC(e.target.value)}
              aria-invalid={Boolean(errors.max_temperature_c)}
            />
            {errors.max_temperature_c && (
              <p className="text-xs text-rose-600">{errors.max_temperature_c}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="hd-prio">Priority (1–5) *</Label>
            <Input
              id="hd-prio"
              type="number"
              min={1}
              max={5}
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              aria-invalid={Boolean(errors.priority)}
            />
            {errors.priority && <p className="text-xs text-rose-600">{errors.priority}</p>}
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : isEdit ? "Save Changes" : "Create Heat Demand"}
        </Button>
      </div>
    </form>
  );
}
