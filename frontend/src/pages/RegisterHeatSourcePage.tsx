import { useState, type FormEvent } from "react";
import { thermalBankApi } from "../services/apiClient";
import type { Factory, HeatSourceType } from "../types";

interface RegisterHeatSourcePageProps {
  factories: Factory[];
  onSuccess: () => Promise<void>;
}

const SOURCE_TYPES: HeatSourceType[] = [
  "kiln_exhaust",
  "furnace_offgas",
  "slag_cooling",
  "dryer_exhaust",
  "boiler_flue",
  "compressor_heat",
  "other",
];

export function RegisterHeatSourcePage({ factories, onSuccess }: RegisterHeatSourcePageProps) {
  const [factoryId, setFactoryId] = useState(factories[0]?.id ?? "");
  const [name, setName] = useState("");
  const [sourceType, setSourceType] = useState<HeatSourceType>("kiln_exhaust");
  const [thermalPowerKw, setThermalPowerKw] = useState("1000");
  const [recoverablePowerKw, setRecoverablePowerKw] = useState("750");
  const [temperatureC, setTemperatureC] = useState("320");
  const [minRecoverableTempC, setMinRecoverableTempC] = useState("120");
  const [availabilityFactor, setAvailabilityFactor] = useState("0.92");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const selectedFactoryId = factoryId || factories[0]?.id || "";

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedFactoryId) {
      setMessage({ type: "err", text: "Please select a facility first." });
      return;
    }
    setSubmitting(true);
    setMessage(null);
    try {
      await thermalBankApi.createHeatSource(selectedFactoryId, {
        name,
        source_type: sourceType,
        thermal_power_kw: Number(thermalPowerKw),
        recoverable_power_kw: Number(recoverablePowerKw),
        temperature_c: Number(temperatureC),
        min_recoverable_temp_c: Number(minRecoverableTempC),
        availability_factor: Number(availabilityFactor),
        is_active: true,
      });
      setName("");
      setMessage({ type: "ok", text: "Heat source registered successfully." });
      await onSuccess();
    } catch (err) {
      setMessage({ type: "err", text: err instanceof Error ? err.message : "Registration failed" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Register Waste Heat Source</h2>
        <p className="text-sm text-slate-400">Attach a new recoverable thermal stream to an existing facility.</p>
      </div>

      {message && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            message.type === "ok"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/40 bg-rose-500/10 text-rose-200"
          }`}
        >
          {message.text}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="rounded-xl bg-slate-900 border border-slate-800 p-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">Facility</label>
          <select
            value={selectedFactoryId}
            onChange={(e) => setFactoryId(e.target.value)}
            className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
          >
            {factories.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Stream Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Clinker Cooler Exhaust"
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Source Type</label>
            <select
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value as HeatSourceType)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
            >
              {SOURCE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t.replace("_", " ")}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Thermal Power (kW)</label>
            <input
              required
              type="number"
              min="1"
              step="any"
              value={thermalPowerKw}
              onChange={(e) => setThermalPowerKw(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Recoverable Power (kW)</label>
            <input
              required
              type="number"
              min="1"
              step="any"
              value={recoverablePowerKw}
              onChange={(e) => setRecoverablePowerKw(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Source Temp (°C)</label>
            <input
              required
              type="number"
              step="any"
              value={temperatureC}
              onChange={(e) => setTemperatureC(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Min Recoverable (°C)</label>
            <input
              required
              type="number"
              step="any"
              value={minRecoverableTempC}
              onChange={(e) => setMinRecoverableTempC(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Availability (0-1)</label>
            <input
              required
              type="number"
              min="0"
              max="1"
              step="0.01"
              value={availabilityFactor}
              onChange={(e) => setAvailabilityFactor(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-sm font-medium text-white transition-colors"
        >
          {submitting ? "Registering..." : "Register Heat Source"}
        </button>
      </form>
    </div>
  );
}
