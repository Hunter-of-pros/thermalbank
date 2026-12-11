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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface FactoryHeatDatum {
  name: string;
  thermal_power_kw: number;
  recoverable_power_kw: number;
}

export function HeatGenerationChart({
  data,
  dark = false,
}: {
  data: FactoryHeatDatum[];
  dark?: boolean;
}) {
  return (
    <Card
      className={cn(
        dark && "border-slate-800/90 bg-slate-950/75 text-slate-100",
      )}
    >
      <CardHeader>
        <CardTitle className={cn(dark && "text-white")}>
          Installed Heat Generation by Factory (kW)
        </CardTitle>
        <CardDescription className={cn(dark && "text-slate-400")}>
          Rated thermal power output vs. recoverable waste-heat capacity (kW)
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 18, right: 16, left: 12, bottom: 24 }}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={dark ? "#1e293b" : "#e2e8f0"}
                vertical={false}
              />
              <XAxis
                dataKey="name"
                interval={0}
                angle={-12}
                textAnchor="end"
                height={48}
                tick={{ fontSize: 10, fill: dark ? "#94a3b8" : "#64748b" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: dark ? "#94a3b8" : "#64748b" }}
                tickLine={false}
                axisLine={false}
                unit=" kW"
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
              <Bar
                dataKey="thermal_power_kw"
                name="Total Thermal (kW)"
                fill={dark ? "#475569" : "#94a3b8"}
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="recoverable_power_kw"
                name="Recoverable (kW)"
                fill="#14b8a6"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
