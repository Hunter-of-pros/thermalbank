import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { ThermalParkState } from "../hooks/useThermalData";

interface EnvironmentalImpactPageProps {
  data: ThermalParkState;
}

const COLORS = ["#10b981", "#38bdf8", "#f59e0b", "#a78bfa", "#fb7185"];

export function EnvironmentalImpactPage({ data }: EnvironmentalImpactPageProps) {
  const activeSources = data.heatSources.filter((s) => s.is_active);
  const totalRecoverableKw = activeSources.reduce((sum, s) => sum + s.recoverable_power_kw, 0);
  const annualMwh = (totalRecoverableKw * 8760 * 0.85) / 1000;
  const annualCo2Tonnes = annualMwh * 0.202;

  const byTypeMap = new Map<string, number>();
  for (const s of activeSources) {
    byTypeMap.set(s.source_type, (byTypeMap.get(s.source_type) ?? 0) + s.recoverable_power_kw);
  }
  const pieData = Array.from(byTypeMap.entries()).map(([name, value]) => ({
    name: name.replace("_", " "),
    value: Math.round(value),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Environmental Impact</h2>
        <p className="text-sm text-slate-400">
          Projected decarbonization and fossil-fuel displacement from registered waste heat streams.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-5">
          <p className="text-xs uppercase tracking-wider text-slate-400">Annual Recoverable Energy</p>
          <p className="mt-2 text-2xl font-bold text-emerald-400">{Math.round(annualMwh).toLocaleString()} MWh/yr</p>
        </div>
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-5">
          <p className="text-xs uppercase tracking-wider text-slate-400">Annual CO₂ Displacement</p>
          <p className="mt-2 text-2xl font-bold text-teal-300">{Math.round(annualCo2Tonnes).toLocaleString()} tCO₂/yr</p>
        </div>
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-5">
          <p className="text-xs uppercase tracking-wider text-slate-400">Active Heat Sources</p>
          <p className="mt-2 text-2xl font-bold text-sky-400">{activeSources.length}</p>
        </div>
      </div>

      <div className="rounded-xl bg-slate-900 border border-slate-800 p-5">
        <h3 className="text-base font-semibold text-white mb-4">Recoverable Heat by Source Type (kW)</h3>
        <div className="h-72 w-full">
          {pieData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-slate-500">
              No active heat sources available.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label>
                  {pieData.map((_, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    color: "#f8fafc",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
