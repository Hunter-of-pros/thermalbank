import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import type { SimulationTimestep } from "@/types";

interface HeatUtilizationChartProps {
  series: SimulationTimestep[];
  isMock?: boolean;
  dark?: boolean;
}

export function HeatUtilizationChart({
  series,
  isMock = false,
  dark = false,
}: HeatUtilizationChartProps) {
  const data = series.map((pt) => ({
    hour: `H${pt.hour_index}`,
    recoverable: pt.recoverable_heat_kwh,
    internal_reuse: pt.internal_reuse_kwh,
    transferred: pt.transferred_heat_kwh,
    rejected: pt.rejected_heat_kwh,
  }));

  return (
    <Card
      className={cn(
        dark && "border-slate-800/90 bg-slate-950/75 text-slate-100",
      )}
    >
      <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
        <div>
          <CardTitle className={cn(dark && "text-white")}>
            Heat Recovery & Utilization (kWh)
          </CardTitle>
          <CardDescription className={cn(dark && "text-slate-400")}>
            Hourly recoverable energy, internal reuse, inter-factory transfer, and ambient rejection
          </CardDescription>
        </div>
        {isMock && (
          <Badge tone={dark ? "dark" : "neutral"} className="font-mono-tech">
            Mock Baseline
          </Badge>
        )}
      </CardHeader>
      <CardContent>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 18, right: 16, left: 12, bottom: 4 }}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={dark ? "#1e293b" : "#e2e8f0"}
                vertical={false}
              />
              <XAxis
                dataKey="hour"
                tick={{ fontSize: 11, fill: dark ? "#94a3b8" : "#64748b" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: dark ? "#94a3b8" : "#64748b" }}
                tickLine={false}
                axisLine={false}
                unit=" kWh"
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: dark ? "#0f172a" : "#ffffff",
                  borderColor: dark ? "#334155" : "#e2e8f0",
                  color: dark ? "#f8fafc" : "#0f172a",
                  borderRadius: "0.5rem",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Area
                type="monotone"
                dataKey="recoverable"
                name="Recoverable (kWh)"
                stroke="#14b8a6"
                fill={dark ? "rgba(20,184,166,0.16)" : "#ccfbf1"}
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="transferred"
                name="Transferred (kWh)"
                stroke="#22d3ee"
                fill={dark ? "rgba(34,211,238,0.14)" : "#cffafe"}
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="internal_reuse"
                name="Internal Reuse (kWh)"
                stroke="#10b981"
                fill={dark ? "rgba(16,185,129,0.14)" : "#d1fae5"}
                strokeWidth={1.75}
              />
              <Area
                type="monotone"
                dataKey="rejected"
                name="Rejected (kWh)"
                stroke="#f59e0b"
                fill={dark ? "rgba(245,158,11,0.12)" : "#fef3c7"}
                strokeWidth={1.5}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
