import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/common/StateViews";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/primitives";
import { fmtNumber } from "@/lib/format";
import type { SimulationTimestep } from "@/types";

interface TimestepTrendsChartProps {
  series: SimulationTimestep[];
  isMock?: boolean;
}

export function TimestepTrendsChart({ series, isMock = false }: TimestepTrendsChartProps) {
  if (series.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Timestep Energy & Storage Trends</CardTitle>
          <CardDescription>Hourly simulation series</CardDescription>
        </CardHeader>
        <CardContent>
          <EmptyState
            title="No timestep series available"
            description="This simulation response returned an empty timestep_series array."
          />
        </CardContent>
      </Card>
    );
  }

  const data = series.map((pt) => ({
    hour: `H${pt.hour_index}`,
    internal_reuse_kwh: pt.internal_reuse_kwh,
    transferred_heat_kwh: pt.transferred_heat_kwh,
    electricity_generated_kwh: pt.electricity_generated_kwh,
    rejected_heat_kwh: pt.rejected_heat_kwh,
    storage_soc_pct: pt.storage_soc_pct,
  }));

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Chart 1: Energy Flows in kWh */}
      <Card>
        <CardHeader className="flex flex-wrap flex-row items-start justify-between gap-2 space-y-0">
          <div>
            <CardTitle>Timestep Energy Utilization (kWh)</CardTitle>
            <CardDescription>
              Internal reuse, inter-factory transfer, ORC electricity, and rejected heat per hour_index
            </CardDescription>
          </div>
          {isMock && <Badge tone="neutral">Mock Series</Badge>}
        </CardHeader>
        <CardContent>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 8, right: 16, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="hour" tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  tickLine={false}
                  axisLine={false}
                  unit=" kWh"
                />
                <Tooltip
                  formatter={(value: number, name: string) => [
                    `${fmtNumber(value, 1)} kWh`,
                    name,
                  ]}
                  contentStyle={{
                    backgroundColor: "#ffffff",
                    borderColor: "#e2e8f0",
                    borderRadius: "0.5rem",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Line
                  type="monotone"
                  dataKey="internal_reuse_kwh"
                  name="Internal Reuse (kWh)"
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="transferred_heat_kwh"
                  name="Transferred Heat (kWh)"
                  stroke="#0d9488"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="electricity_generated_kwh"
                  name="ORC Electricity (kWh)"
                  stroke="#0284c7"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="rejected_heat_kwh"
                  name="Rejected Heat (kWh)"
                  stroke="#f59e0b"
                  strokeWidth={1.75}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Chart 2: Storage State of Charge in % (Dedicated Percentage Axis) */}
      <Card>
        <CardHeader className="flex flex-wrap flex-row items-start justify-between gap-2 space-y-0">
          <div>
            <CardTitle>Thermal Storage State of Charge (%)</CardTitle>
            <CardDescription>
              Storage fill percentage across simulation hour_index (0–100%)
            </CardDescription>
          </div>
          {isMock && <Badge tone="neutral">Mock Series</Badge>}
        </CardHeader>
        <CardContent>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="hour" tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  tickLine={false}
                  axisLine={false}
                  unit="%"
                />
                <Tooltip
                  formatter={(value: number) => [`${fmtNumber(value, 1)}%`, "Storage SoC"]}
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
                  dataKey="storage_soc_pct"
                  name="Storage SoC (%)"
                  stroke="#0d9488"
                  fill="#ccfbf1"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
