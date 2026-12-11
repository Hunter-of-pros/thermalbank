import type { ORCConfiguration, StorageConfiguration } from "../types";

interface RecoveryTechPageProps {
  storage: StorageConfiguration | null;
  orc: ORCConfiguration | null;
}

export function RecoveryTechPage({ storage, orc }: RecoveryTechPageProps) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Recovery Technology Comparison</h2>
        <p className="text-sm text-slate-400">
          Compare Central Thermal Energy Storage against Organic Rankine Cycle (ORC) power generation using live API configurations.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Thermal Storage Card */}
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-emerald-400">
              {storage?.name ?? "Thermal Energy Storage"}
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-xs bg-emerald-500/15 text-emerald-300 uppercase">
              {storage?.medium.replace("_", " ") ?? "N/A"}
            </span>
          </div>

          {storage ? (
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg bg-slate-950/70 p-3">
                <dt className="text-xs text-slate-400">Capacity</dt>
                <dd className="font-semibold text-white">{storage.capacity_kwh.toLocaleString()} kWh</dd>
              </div>
              <div className="rounded-lg bg-slate-950/70 p-3">
                <dt className="text-xs text-slate-400">Operating Temp</dt>
                <dd className="font-semibold text-white">{storage.operating_temp_c} °C</dd>
              </div>
              <div className="rounded-lg bg-slate-950/70 p-3">
                <dt className="text-xs text-slate-400">Max Charge / Discharge</dt>
                <dd className="font-semibold text-white">
                  {storage.max_charge_power_kw} / {storage.max_discharge_power_kw} kW
                </dd>
              </div>
              <div className="rounded-lg bg-slate-950/70 p-3">
                <dt className="text-xs text-slate-400">Round-Trip Efficiency</dt>
                <dd className="font-semibold text-white">
                  {((storage.charge_efficiency_pct * storage.discharge_efficiency_pct) / 100).toFixed(1)}%
                </dd>
              </div>
            </dl>
          ) : (
            <p className="text-sm text-slate-500">Storage configuration unavailable.</p>
          )}
        </div>

        {/* ORC Card */}
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-sky-400">
              {orc?.name ?? "ORC Electricity Unit"}
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-xs bg-sky-500/15 text-sky-300 uppercase">
              {orc?.working_fluid ?? "N/A"}
            </span>
          </div>

          {orc ? (
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg bg-slate-950/70 p-3">
                <dt className="text-xs text-slate-400">Thermal Input Range</dt>
                <dd className="font-semibold text-white">
                  {orc.min_thermal_input_kw} – {orc.max_thermal_input_kw} kW
                </dd>
              </div>
              <div className="rounded-lg bg-slate-950/70 p-3">
                <dt className="text-xs text-slate-400">Nominal Input Temp</dt>
                <dd className="font-semibold text-white">{orc.nominal_input_temp_c} °C</dd>
              </div>
              <div className="rounded-lg bg-slate-950/70 p-3">
                <dt className="text-xs text-slate-400">Electrical Efficiency</dt>
                <dd className="font-semibold text-white">{orc.electrical_efficiency_pct}%</dd>
              </div>
              <div className="rounded-lg bg-slate-950/70 p-3">
                <dt className="text-xs text-slate-400">Parasitic Load</dt>
                <dd className="font-semibold text-white">{orc.parasitic_load_pct}%</dd>
              </div>
            </dl>
          ) : (
            <p className="text-sm text-slate-500">ORC configuration unavailable.</p>
          )}
        </div>
      </div>
    </div>
  );
}
