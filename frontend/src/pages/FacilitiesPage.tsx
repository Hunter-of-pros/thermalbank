import { useState } from "react";
import { isSimulatedRecord, type ThermalParkState } from "../hooks/useThermalData";
import { thermalBankApi } from "../services/apiClient";

interface FacilitiesPageProps {
  data: ThermalParkState;
  onRefresh: () => Promise<void>;
}

export function FacilitiesPage({ data, onRefresh }: FacilitiesPageProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleDeleteSource = async (id: string) => {
    setBusyId(id);
    setActionError(null);
    try {
      await thermalBankApi.deleteHeatSource(id);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to delete heat source");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteDemand = async (id: string) => {
    setBusyId(id);
    setActionError(null);
    try {
      await thermalBankApi.deleteHeatDemand(id);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to delete heat demand");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Facilities & Thermal Streams</h2>
        <p className="text-sm text-slate-400">
          Registered industrial facilities with their attached waste heat sources and process demands.
        </p>
      </div>

      {actionError && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {actionError}
        </div>
      )}

      <div className="space-y-4">
        {data.factories.map((factory) => {
          const sources = data.heatSources.filter((s) => s.factory_id === factory.id);
          const demands = data.heatDemands.filter((d) => d.factory_id === factory.id);
          const simulated = isSimulatedRecord(factory.name);

          return (
            <div key={factory.id} className="rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-semibold text-white">{factory.name}</h3>
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-800 text-slate-300 uppercase">
                    {factory.factory_type.replace("_", " ")}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-300 uppercase">
                    {factory.role}
                  </span>
                  {simulated && (
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      Simulated Seed Data
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-400">
                  Coords: ({factory.coordinates.x_m}m, {factory.coordinates.z_m}m)
                </span>
              </div>

              {factory.description && <p className="text-sm text-slate-400">{factory.description}</p>}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
                {/* Heat Sources */}
                <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-400 mb-3">
                    Heat Sources ({sources.length})
                  </h4>
                  {sources.length === 0 ? (
                    <p className="text-xs text-slate-500">No heat sources attached.</p>
                  ) : (
                    <ul className="space-y-2">
                      {sources.map((s) => (
                        <li
                          key={s.id}
                          className="flex items-center justify-between gap-2 rounded-md bg-slate-900/90 px-3 py-2 text-xs"
                        >
                          <div>
                            <p className="font-medium text-slate-200">{s.name}</p>
                            <p className="text-slate-400">
                              {s.recoverable_power_kw} kW recoverable @ {s.temperature_c}°C ({s.source_type})
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={busyId === s.id}
                            onClick={() => void handleDeleteSource(s.id)}
                            className="px-2 py-1 rounded bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 disabled:opacity-50"
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Heat Demands */}
                <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-sky-400 mb-3">
                    Heat Demands ({demands.length})
                  </h4>
                  {demands.length === 0 ? (
                    <p className="text-xs text-slate-500">No heat demands attached.</p>
                  ) : (
                    <ul className="space-y-2">
                      {demands.map((d) => (
                        <li
                          key={d.id}
                          className="flex items-center justify-between gap-2 rounded-md bg-slate-900/90 px-3 py-2 text-xs"
                        >
                          <div>
                            <p className="font-medium text-slate-200">{d.name}</p>
                            <p className="text-slate-400">
                              {d.required_power_kw} kW @ {d.required_temperature_c}°C • Priority {d.priority}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={busyId === d.id}
                            onClick={() => void handleDeleteDemand(d.id)}
                            className="px-2 py-1 rounded bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 disabled:opacity-50"
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
