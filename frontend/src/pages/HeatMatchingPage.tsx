import { useState } from "react";
import { ApiClientError, thermalBankApi } from "../services/apiClient";
import type { AIMatchResult } from "../types";

export function HeatMatchingPage() {
  const [minTempApproach, setMinTempApproach] = useState("10");
  const [maxDistance, setMaxDistance] = useState("1000");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AIMatchResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runMatching = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await thermalBankApi.matchHeat({
        min_temp_approach_c: Number(minTempApproach),
        max_distance_m: Number(maxDistance),
        pipe_loss_per_100m_pct: 1.5,
      });
      setResult(res);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 501) {
        setError("AI Heat Matching engine is not implemented yet on the backend (501).");
      } else {
        setError(err instanceof Error ? err.message : "Failed to run heat matching");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">AI Heat Matching Results</h2>
        <p className="text-sm text-slate-400">
          Match industrial waste heat sources with compatible process demands via <code className="text-slate-300">POST /ai/match-heat</code>.
        </p>
      </div>

      <div className="rounded-xl bg-slate-900 border border-slate-800 p-5 flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">Min Temp Approach (°C)</label>
          <input
            type="number"
            min="0"
            step="1"
            value={minTempApproach}
            onChange={(e) => setMinTempApproach(e.target.value)}
            className="w-40 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">Max Distance (m)</label>
          <input
            type="number"
            min="10"
            step="50"
            value={maxDistance}
            onChange={(e) => setMaxDistance(e.target.value)}
            className="w-40 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white"
          />
        </div>
        <button
          type="button"
          onClick={() => void runMatching()}
          disabled={loading}
          className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-sm font-medium text-white transition-colors"
        >
          {loading ? "Matching..." : "Run AI Heat Matching"}
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          {error}
        </div>
      )}

      {result && (
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-white">
              Matched Pairs ({result.matches.length})
            </h3>
            <span className="text-xs text-slate-400">
              Generated: {new Date(result.generated_at).toLocaleString()}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2 pr-4">Source ID</th>
                  <th className="py-2 pr-4">Demand ID</th>
                  <th className="py-2 pr-4">Score</th>
                  <th className="py-2 pr-4">Feasible (kW)</th>
                  <th className="py-2 pr-4">Distance (m)</th>
                  <th className="py-2">Est. Loss (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {result.matches.map((m, idx) => (
                  <tr key={`${m.source_id}-${m.demand_id}-${idx}`} className="text-slate-200">
                    <td className="py-2.5 pr-4 font-mono">{m.source_id.slice(0, 8)}…</td>
                    <td className="py-2.5 pr-4 font-mono">{m.demand_id.slice(0, 8)}…</td>
                    <td className="py-2.5 pr-4 text-emerald-400 font-semibold">
                      {(m.match_score * 100).toFixed(0)}%
                    </td>
                    <td className="py-2.5 pr-4">{m.feasible_power_kw.toFixed(1)}</td>
                    <td className="py-2.5 pr-4">{m.distance_m.toFixed(1)}</td>
                    <td className="py-2.5">{m.estimated_loss_pct.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
