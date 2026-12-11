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
import type { SimulationTimestep } from "@/types";

interface HeatUtilizationChartProps {
  series: SimulationTimestep[];
  isMock?: boolean;
}

export function HeatUtilizationChart({ series, isMock = false }: HeatUtilizationChartProps) {
  const data = series.map((pt) => ({
    hour: `H${pt.hour_index}`,
    recoverable: pt.recoverable_heat_kwh,
    reused: pt.internal_reuse_kwh + pt.transferred_heat_kwh,
    rejected: pt.rejected_heat_kwh,
  }));

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
        <div>
          <CardTitle>Heat Recovery & Utilization</CardTitle>
          <CardDescription>24-hour energy recovery vs. ambient rejection (kWh)</CardDescription>
        </div>
        {isMock && <Badge tone="neutral">Mock Baseline</Badge>}
      </CardHeader>
      <CardContent>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="hour" tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#ffffff",
                  borderColor: "#e2e8f0",
                  borderRadius: "0.5rem",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Area
                type="monotone"
                dataKey="recoverable"
                name="Recoverable (kWh)"
                stroke="#0d9488"
                fill="#ccfbf1"
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="reused"
                name="Reused & Transferred (kWh)"
                stroke="#10b981"
                fill="#d1fae5"
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="rejected"
                name="Rejected (kWh)"
                stroke="#f59e0b"
                fill="#fef3c7"
                strokeWidth={1.5}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
