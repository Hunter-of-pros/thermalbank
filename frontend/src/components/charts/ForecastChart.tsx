import {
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
import { Badge } from "@/components/ui/primitives";
import { fmtDateTime, fmtNumber, fmtTemp } from "@/lib/format";
import type { ForecastPoint } from "@/types";

interface ForecastChartProps {
  points: ForecastPoint[];
  isMock?: boolean;
}

interface TooltipPayloadItem {
  payload?: ForecastPoint & { label: string };
}

function ForecastTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }
  const pt = payload[0].payload;

  return (
    <div className="rounded-md border border-slate-200 bg-white p-3 text-xs shadow-md">
      <p className="font-semibold text-slate-900">
        +{pt.hour_offset}h · {fmtDateTime(pt.timestamp)}
      </p>
      <div className="mt-1.5 space-y-1 tabular">
        <p className="text-teal-700">
          Predicted Demand: <strong>{fmtNumber(pt.predicted_demand_kw, 1)} kW</strong>
        </p>
        <p className="text-slate-600">
          Bounds: {fmtNumber(pt.lower_bound_kw, 1)} – {fmtNumber(pt.upper_bound_kw, 1)} kW
        </p>
        <p className="text-slate-600">
          Predicted Temp: {fmtTemp(pt.predicted_temp_c)}
        </p>
      </div>
    </div>
  );
}

export function ForecastChart({ points, isMock = false }: ForecastChartProps) {
  if (points.length === 0) {
    return (
      <EmptyState
        title="No forecast points returned"
        description="The forecast response contained an empty points array."
      />
    );
  }

  const data = points.map((pt) => ({
    ...pt,
    label: `+${pt.hour_offset}h`,
  }));

  return (
    <div className="rounded-md border bg-white p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            Forecast Thermal Demand Power (kW)
          </p>
          <p className="text-xs text-muted-foreground">
            Hourly predicted demand power (kW) with lower and upper confidence bounds
          </p>
        </div>
        {isMock && <Badge tone="neutral">Mock Schedule Baseline</Badge>}
      </div>

      <div className="h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 16, left: 4, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} />
            <YAxis
              tick={{ fontSize: 11, fill: "#64748b" }}
              tickLine={false}
              axisLine={false}
              unit=" kW"
            />
            <Tooltip content={<ForecastTooltip />} />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <Line
              type="monotone"
              dataKey="upper_bound_kw"
              name="Upper Bound (kW)"
              stroke="#94a3b8"
              strokeDasharray="4 4"
              strokeWidth={1.5}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="predicted_demand_kw"
              name="Predicted Demand (kW)"
              stroke="#0d9488"
              strokeWidth={2}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="lower_bound_kw"
              name="Lower Bound (kW)"
              stroke="#64748b"
              strokeDasharray="4 4"
              strokeWidth={1.5}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
