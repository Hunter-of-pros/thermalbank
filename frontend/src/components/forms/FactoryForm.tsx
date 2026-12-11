import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/primitives";
import { humanize } from "@/lib/utils";
import type { Factory, FactoryCreate, FactoryRole, FactoryType } from "@/types";

const FACTORY_TYPES: FactoryType[] = ["cement", "steel", "textile", "food_processing"];
const FACTORY_ROLES: FactoryRole[] = ["producer", "consumer", "prosumer"];

interface FactoryFormProps {
  initialFactory?: Factory | null;
  isSubmitting: boolean;
  submitError: string | null;
  onSubmit: (payload: FactoryCreate) => Promise<void>;
  onCancel: () => void;
}

interface FormErrors {
  name?: string;
  description?: string;
  x_m?: string;
  y_m?: string;
  z_m?: string;
  latitude?: string;
  longitude?: string;
  start_hour?: string;
  end_hour?: string;
  days_per_week?: string;
  capacity_factor?: string;
}

export function FactoryForm({
  initialFactory,
  isSubmitting,
  submitError,
  onSubmit,
  onCancel,
}: FactoryFormProps) {
  const [name, setName] = React.useState(initialFactory?.name ?? "");
  const [factoryType, setFactoryType] = React.useState<FactoryType>(
    initialFactory?.factory_type ?? "cement",
  );
  const [role, setRole] = React.useState<FactoryRole>(initialFactory?.role ?? "producer");
  const [description, setDescription] = React.useState(initialFactory?.description ?? "");
  const [xM, setXM] = React.useState(String(initialFactory?.coordinates.x_m ?? 0));
  const [yM, setYM] = React.useState(String(initialFactory?.coordinates.y_m ?? 0));
  const [zM, setZM] = React.useState(String(initialFactory?.coordinates.z_m ?? 0));
  const [latitude, setLatitude] = React.useState(
    initialFactory?.coordinates.latitude != null ? String(initialFactory.coordinates.latitude) : "",
  );
  const [longitude, setLongitude] = React.useState(
    initialFactory?.coordinates.longitude != null ? String(initialFactory.coordinates.longitude) : "",
  );
  const [startHour, setStartHour] = React.useState(
    String(initialFactory?.operating_schedule.start_hour ?? 6),
  );
  const [endHour, setEndHour] = React.useState(
    String(initialFactory?.operating_schedule.end_hour ?? 22),
  );
  const [daysPerWeek, setDaysPerWeek] = React.useState(
    String(initialFactory?.operating_schedule.days_per_week ?? 6),
  );
  const [capacityFactor, setCapacityFactor] = React.useState(
    String(initialFactory?.operating_schedule.capacity_factor ?? 0.85),
  );
  const [isActive, setIsActive] = React.useState(initialFactory?.is_active ?? true);
  const [errors, setErrors] = React.useState<FormErrors>({});

  const parseFinite = (raw: string): number | null => {
    if (raw.trim() === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  };

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    const trimmedName = name.trim();
    if (trimmedName.length < 1 || trimmedName.length > 120) {
      next.name = "Factory name must be between 1 and 120 characters.";
    }
    if (description.trim().length > 500) {
      next.description = "Description cannot exceed 500 characters.";
    }
    const nx = parseFinite(xM);
    const ny = parseFinite(yM);
    const nz = parseFinite(zM);
    if (nx === null) next.x_m = "X coordinate is required.";
    if (ny === null) next.y_m = "Y coordinate is required.";
    if (nz === null) next.z_m = "Z coordinate is required.";

    if (latitude.trim() !== "") {
      const lat = parseFinite(latitude);
      if (lat === null || lat < -90 || lat > 90) {
        next.latitude = "Latitude must be between -90 and 90.";
      }
    }
    if (longitude.trim() !== "") {
      const lon = parseFinite(longitude);
      if (lon === null || lon < -180 || lon > 180) {
        next.longitude = "Longitude must be between -180 and 180.";
      }
    }

    const sh = parseFinite(startHour);
    const eh = parseFinite(endHour);
    const dpw = parseFinite(daysPerWeek);
    const cf = parseFinite(capacityFactor);

    if (sh === null || !Number.isInteger(sh) || sh < 0 || sh > 23) {
      next.start_hour = "Start hour must be an integer from 0 to 23.";
    }
    if (eh === null || !Number.isInteger(eh) || eh < 1 || eh > 24) {
      next.end_hour = "End hour must be an integer from 1 to 24.";
    } else if (sh !== null && eh <= sh) {
      next.end_hour = "End hour must be greater than start hour.";
    }
    if (dpw === null || !Number.isInteger(dpw) || dpw < 1 || dpw > 7) {
      next.days_per_week = "Days per week must be between 1 and 7.";
    }
    if (cf === null || cf < 0 || cf > 1) {
      next.capacity_factor = "Capacity factor must be between 0.0 and 1.0.";
    }
    return next;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const payload: FactoryCreate = {
      name: name.trim(),
      factory_type: factoryType,
      role,
      description: description.trim() ? description.trim() : null,
      coordinates: {
        x_m: Number(xM),
        y_m: Number(yM),
        z_m: Number(zM),
        latitude: latitude.trim() ? Number(latitude) : null,
        longitude: longitude.trim() ? Number(longitude) : null,
      },
      operating_schedule: {
        start_hour: Number(startHour),
        end_hour: Number(endHour),
        days_per_week: Number(daysPerWeek),
        capacity_factor: Number(capacityFactor),
      },
      is_active: isActive,
    };

    await onSubmit(payload);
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
          <CardTitle>Factory Identity</CardTitle>
          <CardDescription>Core classification and operational status</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="factory-name">Factory Name *</Label>
            <Input
              id="factory-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Atlas Cement Works"
              aria-invalid={Boolean(errors.name)}
            />
            {errors.name && <p className="text-xs text-rose-600">{errors.name}</p>}
          </div>

          <div className="space-y-1.5">
            <Label>Industry Type *</Label>
            <Select value={factoryType} onValueChange={(v) => setFactoryType(v as FactoryType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FACTORY_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {humanize(t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Park Role *</Label>
            <Select value={role} onValueChange={(v) => setRole(v as FactoryRole)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FACTORY_ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {humanize(r)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="factory-desc">Description</Label>
            <Textarea
              id="factory-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional process summary..."
            />
            {errors.description && <p className="text-xs text-rose-600">{errors.description}</p>}
          </div>

          <div className="flex items-center justify-between rounded-md border bg-slate-50/70 px-3 py-2.5 sm:col-span-2">
            <div>
              <p className="text-sm font-medium text-slate-900">Active in Industrial Park</p>
              <p className="text-xs text-muted-foreground">
                Inactive factories are excluded from active heat matching
              </p>
            </div>
            <Switch checked={isActive} onCheckedChange={setIsActive} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Site Coordinates</CardTitle>
          <CardDescription>3D park coordinates (meters) and optional WGS84 position</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="coord-x">X (m) *</Label>
            <Input id="coord-x" type="number" step="any" value={xM} onChange={(e) => setXM(e.target.value)} aria-invalid={Boolean(errors.x_m)} />
            {errors.x_m && <p className="text-xs text-rose-600">{errors.x_m}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="coord-y">Y (m) *</Label>
            <Input id="coord-y" type="number" step="any" value={yM} onChange={(e) => setYM(e.target.value)} aria-invalid={Boolean(errors.y_m)} />
            {errors.y_m && <p className="text-xs text-rose-600">{errors.y_m}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="coord-z">Z (m) *</Label>
            <Input id="coord-z" type="number" step="any" value={zM} onChange={(e) => setZM(e.target.value)} aria-invalid={Boolean(errors.z_m)} />
            {errors.z_m && <p className="text-xs text-rose-600">{errors.z_m}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="coord-lat">Latitude (optional)</Label>
            <Input
              id="coord-lat"
              type="number"
              step="any"
              value={latitude}
              onChange={(e) => setLatitude(e.target.value)}
              aria-invalid={Boolean(errors.latitude)}
            />
            {errors.latitude && <p className="text-xs text-rose-600">{errors.latitude}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="coord-lon">Longitude (optional)</Label>
            <Input
              id="coord-lon"
              type="number"
              step="any"
              value={longitude}
              onChange={(e) => setLongitude(e.target.value)}
              aria-invalid={Boolean(errors.longitude)}
            />
            {errors.longitude && <p className="text-xs text-rose-600">{errors.longitude}</p>}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Operating Schedule</CardTitle>
          <CardDescription>Daily operating window and capacity factor</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="sched-start">Start Hour (0–23) *</Label>
            <Input
              id="sched-start"
              type="number"
              min={0}
              max={23}
              value={startHour}
              onChange={(e) => setStartHour(e.target.value)}
              aria-invalid={Boolean(errors.start_hour)}
            />
            {errors.start_hour && <p className="text-xs text-rose-600">{errors.start_hour}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sched-end">End Hour (1–24) *</Label>
            <Input
              id="sched-end"
              type="number"
              min={1}
              max={24}
              value={endHour}
              onChange={(e) => setEndHour(e.target.value)}
              aria-invalid={Boolean(errors.end_hour)}
            />
            {errors.end_hour && <p className="text-xs text-rose-600">{errors.end_hour}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sched-days">Days / Week (1–7) *</Label>
            <Input
              id="sched-days"
              type="number"
              min={1}
              max={7}
              value={daysPerWeek}
              onChange={(e) => setDaysPerWeek(e.target.value)}
              aria-invalid={Boolean(errors.days_per_week)}
            />
            {errors.days_per_week && <p className="text-xs text-rose-600">{errors.days_per_week}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sched-cf">Capacity Factor (0–1) *</Label>
            <Input
              id="sched-cf"
              type="number"
              step="0.01"
              min={0}
              max={1}
              value={capacityFactor}
              onChange={(e) => setCapacityFactor(e.target.value)}
              aria-invalid={Boolean(errors.capacity_factor)}
            />
            {errors.capacity_factor && (
              <p className="text-xs text-rose-600">{errors.capacity_factor}</p>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : initialFactory ? "Save Changes" : "Create Factory"}
        </Button>
      </div>
    </form>
  );
}
