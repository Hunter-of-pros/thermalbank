import { useState, type FormEvent } from "react";
import { thermalBankApi } from "../services/apiClient";
import type { Factory, HeatProcessType } from "../types";

interface RegisterHeatDemandPageProps {
  factories: Factory[];
  onSuccess: () => Promise<void>;
}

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

export function RegisterHeatDemandPage({ factories, onSuccess }: RegisterHeatDemandPageProps) {
  const [factoryId, setFactoryId] = useState(factories[0]?.id ?? "");
  const [name, setName] = useState("");
  const [processType, setProcessType] = useState<HeatProcessType>("dyeing");
  const [requiredPowerKw, setRequiredPowerKw] = useState("450");
  const [requiredTempC, setRequiredTempC] = useState("140");
  const [priority, setPriority] = useState("2");
  const [flexible, setFlexible] = useState(true);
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
      await thermalBankApi.createHeatDemand(selectedFactoryId, {
        name,
        process_type: processType,
        required_power_kw: Number(requiredPowerKw),
        required_temperature_c: Number(requiredTempC),
        priority: Number(priority),
        flexible,
        is_active: true,
      });
      setName("");
      setMessage({ type: "ok", text: "Heat demand registered successfully." });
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
        <h2 className="text-2xl font-bold text-white">Register Process Heat Demand</h2>
        <p className="text-sm text-slate-400">Add a thermal demand sink to an existing facility.</p>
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
            <label className="block text-xs font-medium text-slate-300 mb-1">Process Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Bottle Sterilizer Loop"
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Process Type</label>
            <select
              value={processType}
              onChange={(e) => setProcessType(e.target.value as HeatProcessType)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
            >
              {PROCESS_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t.replace("_", " ")}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Required Power (kW)</label>
            <input
              required
              type="number"
              min="1"
              step="any"
              value={requiredPowerKw}
              onChange={(e) => setRequiredPowerKw(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Required Temp (°C)</label>
            <input
              required
              type="number"
              step="any"
              value={requiredTempC}
              onChange={(e) => setRequiredTempC(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Priority (1-5)</label>
            <input
              required
              type="number"
              min="1"
              max="5"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input
            type="checkbox"
            checked={flexible}
            onChange={(e) => setFlexible(e.target.checked)}
            className="rounded border-slate-700 bg-slate-950"
          />
          Flexible schedule (can be shifted or buffered via thermal storage)
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-sm font-medium text-white transition-colors"
        >
          {submitting ? "Registering..." : "Register Heat Demand"}
        </button>
      </form>
    </div>
  );
}
