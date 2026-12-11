import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/primitives";
import { fmtNumber } from "@/lib/format";
import type { EnergyBalance } from "@/types";

interface EnergyBalanceChartProps {
  balance: EnergyBalance;
  isMock?: boolean;
}

export function EnergyBalanceChart({ balance, isMock = false }: EnergyBalanceChartProps) {
  const data = [
    { pathway: "Total Waste", energy_kwh: balance.total_waste_heat_kwh, color: "#64748b" },
    { pathway: "Recoverable", energy_kwh: balance.total_recoverable_heat_kwh, color: "#0d9488" },
    { pathway: "Unrecoverable", energy_kwh: balance.unrecoverable_heat_kwh, color: "#94a3b8" },
    { pathway: "Internal Reuse", energy_kwh: balance.internal_reuse_kwh, color: "#10b981" },
    {
      pathway: "Transfer Deliv.",
      energy_kwh: balance.transferred_heat_delivered_kwh,
      color: "#14b8a6",
    },
    { pathway: "Transfer Loss", energy_kwh: balance.transfer_losses_kwh, color: "#f59e0b" },
    { pathway: "Storage Charge", energy_kwh: balance.storage_charged_kwh, color: "#0284c7" },
    { pathway: "Storage Disch.", energy_kwh: balance.storage_discharged_kwh, color: "#38bdf8" },
    { pathway: "ORC Input", energy_kwh: balance.orc_thermal_input_kwh, color: "#059669" },
    { pathway: "ORC Electricity", energy_kwh: balance.electricity_generated_kwh, color: "#22c55e" },
    { pathway: "Rejected Heat", energy_kwh: balance.rejected_heat_kwh, color: "#e11d48" },
  ];

  return (
    <Card>
      <CardHeader className="flex flex-wrap flex-row items-start justify-between gap-2 space-y-0">
        <div>
          <CardTitle>Energy Balance Pathways (kWh)</CardTitle>
          <CardDescription>
            Individual simulation energy stages in kWh (downstream pathways allocate portions of recoverable heat and should not be summed together)
          </CardDescription>
        </div>
        {isMock && <Badge tone="neutral">Mock Baseline</Badge>}
      </CardHeader>
      <CardContent>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 18, right: 16, left: 16, bottom: 24 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="pathway"
                tick={{ fontSize: 11, fill: "#64748b" }}
                tickLine={false}
                angle={-20}
                textAnchor="end"
                interval={0}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#64748b" }}
                tickLine={false}
                axisLine={false}
                unit=" kWh"
              />
              <Tooltip
                formatter={(value: number) => [`${fmtNumber(value, 1)} kWh`, "Energy"]}
                contentStyle={{
                  backgroundColor: "#ffffff",
                  borderColor: "#e2e8f0",
                  borderRadius: "0.5rem",
                  fontSize: "12px",
                }}
              />
              <Bar dataKey="energy_kwh" name="Energy (kWh)" radius={[4, 4, 0, 0]}>
                {data.map((entry) => (
                  <Cell key={entry.pathway} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
