import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { isSimulatedRecord, type ThermalParkState } from "../hooks/useThermalData";
import type { NavPage } from "../layouts/DashboardLayout";

interface OverviewPageProps {
  data: ThermalParkState;
  isLoading: boolean;
  error: string | null;
  onNavigate: (page: NavPage) => void;
}

export function OverviewPage({ data, isLoading, error, onNavigate }: OverviewPageProps) {
  const activeSources = data.heatSources.filter((s) => s.is_active);
  const activeDemands = data.heatDemands.filter((d) => d.is_active);

  const totalRecoverableKw = activeSources.reduce((sum, s) => sum + s.recoverable_power_kw, 0);
  const totalDemandKw = activeDemands.reduce((sum, d) => sum + d.required_power_kw, 0);
  const matchableKw = Math.min(totalRecoverableKw, totalDemandKw);
  const estimatedDailySavingsKwh = matchableKw * 24;
  // Standard natural gas displacement factor ~0.202 kg CO2 / kWh_th
  const estimatedDailyCo2Kg = estimatedDailySavingsKwh * 0.202;

  const hasSimulatedData = data.factories.some((f) => isSimulatedRecord(f.name));

  const chartData = data.factories.map((factory) => {
    const supplyKw = data.heatSources
      .filter((s) => s.factory_id === factory.id && s.is_active)
      .reduce((sum, s) => sum + s.recoverable_power_kw, 0);
    const demandKw = data.heatDemands
      .filter((d) => d.factory_id === factory.id && d.is_active)
      .reduce((sum, d) => sum + d.required_power_kw, 0);
    return {
      name: factory.name.replace(" (Simulated)", ""),
      supplyKw: Math.round(supplyKw),
      demandKw: Math.round(demandKw),
    };
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Industrial Park Overview</h2>
          <p className="text-sm text-slate-400">
            Real-time waste heat supply, process demand, and sustainability metrics from the ThermalBank API.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate("register-source")}
            className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-medium text-white transition-colors"
          >
            + Heat Source
          </button>
          <button
            type="button"
            onClick={() => onNavigate("register-demand")}
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-medium text-slate-200 transition-colors"
          >
            + Heat Demand
          </button>
        </div>
      </div>

      {hasSimulatedData && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs sm:text-sm text-amber-200 flex items-center justify-between gap-2">
          <span>
            <strong>Simulated Seed Data Active:</strong> Facilities marked with{" "}
            <code className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-100">(Simulated)</code> are seeded
            baseline records from the backend database.
          </span>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          API Error: {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-5">
          <p className="text-xs uppercase tracking-wider text-slate-400">Recoverable Heat</p>
          <p className="mt-2 text-2xl font-bold text-emerald-400">
            {isLoading ? "—" : `${totalRecoverableKw.toLocaleString()} kW`}
          </p>
          <p className="mt-1 text-xs text-slate-400">{activeSources.length} active heat sources</p>
        </div>

        <div className="rounded-xl bg-slate-900 border border-slate-800 p-5">
          <p className="text-xs uppercase tracking-wider text-slate-400">Process Heat Demand</p>
          <p className="mt-2 text-2xl font-bold text-sky-400">
            {isLoading ? "—" : `${totalDemandKw.toLocaleString()} kW`}
          </p>
          <p className="mt-1 text-xs text-slate-400">{activeDemands.length} active heat demands</p>
        </div>

        <div className="rounded-xl bg-slate-900 border border-slate-800 p-5">
          <p className="text-xs uppercase tracking-wider text-slate-400">Est. Energy Savings</p>
          <p className="mt-2 text-2xl font-bold text-amber-300">
            {isLoading ? "—" : `${Math.round(estimatedDailySavingsKwh).toLocaleString()} kWh/d`}
          </p>
          <p className="mt-1 text-xs text-slate-400">Based on {matchableKw.toLocaleString()} kW matchable load</p>
        </div>

        <div className="rounded-xl bg-slate-900 border border-slate-800 p-5">
          <p className="text-xs uppercase tracking-wider text-slate-400">Est. CO₂ Avoided</p>
          <p className="mt-2 text-2xl font-bold text-teal-300">
            {isLoading ? "—" : `${Math.round(estimatedDailyCo2Kg).toLocaleString()} kg/d`}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {data.factories.length} registered {data.factories.length === 1 ? "facility" : "facilities"}
          </p>
        </div>
      </div>

      {/* Supply vs Demand Chart */}
      <div className="rounded-xl bg-slate-900 border border-slate-800 p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-semibold text-white">Heat Supply vs. Demand by Facility</h3>
            <p className="text-xs text-slate-400">Recoverable thermal power vs. required process power (kW)</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("matching")}
            className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
          >
            Run Heat Matching →
          </button>
        </div>

        <div className="h-72 w-full">
          {chartData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-slate-500">
              {isLoading ? "Loading facility data..." : "No facilities registered yet."}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    color: "#f8fafc",
                  }}
                />
                <Legend />
                <Bar dataKey="supplyKw" name="Recoverable Supply (kW)" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="demandKw" name="Process Demand (kW)" fill="#38bdf8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
