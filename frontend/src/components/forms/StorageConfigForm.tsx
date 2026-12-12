import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { humanize } from "@/lib/utils";
import type { StorageConfiguration, StorageConfigurationUpdate, StorageMedium } from "@/types";

const STORAGE_MEDIA: StorageMedium[] = [
  "molten_salt",
  "therminol_oil",
  "pressurized_water",
  "ceramic_brick",
  "phase_change_material",
];

interface StorageConfigFormProps {
  config: StorageConfiguration;
  isSubmitting: boolean;
  submitError: string | null;
  submitSuccess: string | null;
  onSubmit: (payload: StorageConfigurationUpdate) => Promise<void>;
}

type FormErrors = Partial<Record<keyof StorageConfigurationUpdate, string>>;

export function StorageConfigForm({
  config,
  isSubmitting,
  submitError,
  submitSuccess,
  onSubmit,
}: StorageConfigFormProps) {
  const [name, setName] = React.useState(config.name);
  const [medium, setMedium] = React.useState<StorageMedium>(config.medium);
  const [capacityKwh, setCapacityKwh] = React.useState(String(config.capacity_kwh));
  const [initialEnergyKwh, setInitialEnergyKwh] = React.useState(String(config.initial_energy_kwh));
  const [minSocPct, setMinSocPct] = React.useState(String(config.min_soc_pct));
  const [maxSocPct, setMaxSocPct] = React.useState(String(config.max_soc_pct));
  const [maxChargeKw, setMaxChargeKw] = React.useState(String(config.max_charge_power_kw));
  const [maxDischargeKw, setMaxDischargeKw] = React.useState(String(config.max_discharge_power_kw));
  const [chargeEffPct, setChargeEffPct] = React.useState(String(config.charge_efficiency_pct));
  const [dischargeEffPct, setDischargeEffPct] = React.useState(String(config.discharge_efficiency_pct));
  const [hourlyLossPct, setHourlyLossPct] = React.useState(String(config.hourly_loss_pct));
  const [operatingTempC, setOperatingTempC] = React.useState(String(config.operating_temp_c));
  const [errors, setErrors] = React.useState<FormErrors>({});

  React.useEffect(() => {
    setName(config.name);
    setMedium(config.medium);
    setCapacityKwh(String(config.capacity_kwh));
    setInitialEnergyKwh(String(config.initial_energy_kwh));
    setMinSocPct(String(config.min_soc_pct));
    setMaxSocPct(String(config.max_soc_pct));
    setMaxChargeKw(String(config.max_charge_power_kw));
    setMaxDischargeKw(String(config.max_discharge_power_kw));
    setChargeEffPct(String(config.charge_efficiency_pct));
    setDischargeEffPct(String(config.discharge_efficiency_pct));
    setHourlyLossPct(String(config.hourly_loss_pct));
    setOperatingTempC(String(config.operating_temp_c));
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
    const cap = parseFinite(capacityKwh);
    const initE = parseFinite(initialEnergyKwh);
    const minS = parseFinite(minSocPct);
    const maxS = parseFinite(maxSocPct);
    const maxC = parseFinite(maxChargeKw);
    const maxD = parseFinite(maxDischargeKw);
    const effC = parseFinite(chargeEffPct);
    const effD = parseFinite(dischargeEffPct);
    const loss = parseFinite(hourlyLossPct);
    const temp = parseFinite(operatingTempC);

    if (cap === null || cap <= 0) next.capacity_kwh = "Must be > 0 kWh.";
    if (initE === null || initE < 0) {
      next.initial_energy_kwh = "Must be >= 0 kWh.";
    } else if (cap !== null && initE > cap) {
      next.initial_energy_kwh = "Initial energy cannot exceed storage capacity.";
    }
    if (minS === null || minS < 0 || minS > 100) next.min_soc_pct = "Must be 0–100%.";
    if (maxS === null || maxS < 0 || maxS > 100) {
      next.max_soc_pct = "Must be 0–100%.";
    } else if (minS !== null && maxS <= minS) {
      next.max_soc_pct = "Max SoC must be greater than Min SoC.";
    }
    if (maxC === null || maxC <= 0) next.max_charge_power_kw = "Must be > 0 kW.";
    if (maxD === null || maxD <= 0) next.max_discharge_power_kw = "Must be > 0 kW.";
    if (effC === null || effC <= 0 || effC > 100) next.charge_efficiency_pct = "Must be > 0 and <= 100%.";
    if (effD === null || effD <= 0 || effD > 100) next.discharge_efficiency_pct = "Must be > 0 and <= 100%.";
    if (loss === null || loss < 0 || loss > 20) next.hourly_loss_pct = "Must be 0–20%.";
    if (temp === null || temp <= 0 || temp > 1000) next.operating_temp_c = "Must be > 0 and <= 1000 °C.";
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
      medium,
      capacity_kwh: Number(capacityKwh),
      initial_energy_kwh: Number(initialEnergyKwh),
      min_soc_pct: Number(minSocPct),
      max_soc_pct: Number(maxSocPct),
      max_charge_power_kw: Number(maxChargeKw),
      max_discharge_power_kw: Number(maxDischargeKw),
      charge_efficiency_pct: Number(chargeEffPct),
      discharge_efficiency_pct: Number(dischargeEffPct),
      hourly_loss_pct: Number(hourlyLossPct),
      operating_temp_c: Number(operatingTempC),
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
          <CardTitle>Storage Configuration</CardTitle>
          <CardDescription>Update central thermal bank capacity, SoC bounds, and efficiencies</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="st-name">Storage Name *</Label>
              <Input id="st-name" value={name} onChange={(e) => setName(e.target.value)} />
              {errors.name && <p className="text-xs text-rose-600">{errors.name}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Storage Medium *</Label>
              <Select value={medium} onValueChange={(v) => setMedium(v as StorageMedium)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STORAGE_MEDIA.map((m) => (
                    <SelectItem key={m} value={m}>
                      {humanize(m)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1.5">
              <Label htmlFor="st-cap">Capacity (kWh)</Label>
              <Input id="st-cap" type="number" step="any" value={capacityKwh} onChange={(e) => setCapacityKwh(e.target.value)} />
              {errors.capacity_kwh && <p className="text-xs text-rose-600">{errors.capacity_kwh}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-init">Initial Energy (kWh)</Label>
              <Input id="st-init" type="number" step="any" value={initialEnergyKwh} onChange={(e) => setInitialEnergyKwh(e.target.value)} />
              {errors.initial_energy_kwh && <p className="text-xs text-rose-600">{errors.initial_energy_kwh}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-min-soc">Min SoC (%)</Label>
              <Input id="st-min-soc" type="number" step="any" value={minSocPct} onChange={(e) => setMinSocPct(e.target.value)} />
              {errors.min_soc_pct && <p className="text-xs text-rose-600">{errors.min_soc_pct}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-max-soc">Max SoC (%)</Label>
              <Input id="st-max-soc" type="number" step="any" value={maxSocPct} onChange={(e) => setMaxSocPct(e.target.value)} />
              {errors.max_soc_pct && <p className="text-xs text-rose-600">{errors.max_soc_pct}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-temp">Operating Temp (°C)</Label>
              <Input id="st-temp" type="number" step="any" value={operatingTempC} onChange={(e) => setOperatingTempC(e.target.value)} />
              {errors.operating_temp_c && <p className="text-xs text-rose-600">{errors.operating_temp_c}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-mc">Max Charge (kW)</Label>
              <Input id="st-mc" type="number" step="any" value={maxChargeKw} onChange={(e) => setMaxChargeKw(e.target.value)} />
              {errors.max_charge_power_kw && <p className="text-xs text-rose-600">{errors.max_charge_power_kw}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-md">Max Discharge (kW)</Label>
              <Input id="st-md" type="number" step="any" value={maxDischargeKw} onChange={(e) => setMaxDischargeKw(e.target.value)} />
              {errors.max_discharge_power_kw && <p className="text-xs text-rose-600">{errors.max_discharge_power_kw}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-ec">Charge Eff (%)</Label>
              <Input id="st-ec" type="number" step="any" value={chargeEffPct} onChange={(e) => setChargeEffPct(e.target.value)} />
              {errors.charge_efficiency_pct && <p className="text-xs text-rose-600">{errors.charge_efficiency_pct}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-ed">Discharge Eff (%)</Label>
              <Input id="st-ed" type="number" step="any" value={dischargeEffPct} onChange={(e) => setDischargeEffPct(e.target.value)} />
              {errors.discharge_efficiency_pct && <p className="text-xs text-rose-600">{errors.discharge_efficiency_pct}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="st-loss">Hourly Loss (%)</Label>
              <Input id="st-loss" type="number" step="any" value={hourlyLossPct} onChange={(e) => setHourlyLossPct(e.target.value)} />
              {errors.hourly_loss_pct && <p className="text-xs text-rose-600">{errors.hourly_loss_pct}</p>}
            </div>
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
