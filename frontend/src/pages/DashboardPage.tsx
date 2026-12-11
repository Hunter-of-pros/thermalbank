import React, { useCallback } from "react";
import { aiApiService } from "../services/api";
import { useApiQuery } from "../services/api/useApiQuery";
import type { Factory, Recommendation } from "../types";

export const DashboardPage: React.FC = () => {
  const fetchFactories = useCallback(() => aiApiService.getFactories(), []);
  const fetchRecs = useCallback(() => aiApiService.getRecommendations(), []);

  const factoriesQuery = useApiQuery<Factory[]>(fetchFactories, (d) => d.length === 0);
  const recsQuery = useApiQuery<Recommendation[]>(fetchRecs, (d) => d.length === 0);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 space-y-6">
      <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">ThermalBank AI Waste Heat Intelligence</h1>
          <p className="text-sm text-slate-400">
            Data Provenance: <span className="font-mono text-amber-400">SYNTHETIC_NOT_MEASURED</span> (
            <span className="font-mono">THERMALBANK_SYNTHETIC_GENERATOR</span>)
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="px-3 py-1 rounded-full text-xs font-medium bg-amber-900/50 text-amber-300 border border-amber-700">
            Simulation Status: Pending / SIMULATION_UNAVAILABLE
          </span>
        </div>
      </header>

      <section className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold">Industrial Factories</h2>
          <button
            type="button"
            onClick={factoriesQuery.retry}
            className="px-3 py-1 text-xs rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
          >
            Retry
          </button>
        </div>

        {factoriesQuery.status === "loading" && <p className="text-sm text-slate-400">Loading factories...</p>}
        {factoriesQuery.status === "empty" && <p className="text-sm text-slate-400">No factories returned by backend.</p>}
        {(factoriesQuery.status === "unavailable" || factoriesQuery.status === "error") && (
          <div className="text-sm text-rose-400">
            Backend unavailable or returned error: {factoriesQuery.error}
          </div>
        )}
        {factoriesQuery.status === "success" && factoriesQuery.data && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {factoriesQuery.data.map((f) => (
              <div key={f.id} className="rounded border border-slate-800 bg-slate-950 p-3">
                <div className="font-medium">{f.name}</div>
                <div className="text-xs text-slate-400">
                  {f.factory_type} • {f.role}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold">AI Recommendations (TES &amp; ORC)</h2>
          <button
            type="button"
            onClick={recsQuery.retry}
            className="px-3 py-1 text-xs rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
          >
            Retry
          </button>
        </div>

        {recsQuery.status === "loading" && <p className="text-sm text-slate-400">Loading recommendations...</p>}
        {recsQuery.status === "empty" && <p className="text-sm text-slate-400">No recommendations available.</p>}
        {(recsQuery.status === "unavailable" || recsQuery.status === "error") && (
          <div className="text-sm text-amber-400">
            Recommendations unavailable: {recsQuery.error}
          </div>
        )}
        {recsQuery.status === "success" && recsQuery.data && (
          <ul className="space-y-2">
            {recsQuery.data.map((r) => (
              <li key={r.id} className="rounded border border-slate-800 bg-slate-950 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{r.title}</span>
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                    {r.category} • Priority {r.priority}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">{r.description}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
