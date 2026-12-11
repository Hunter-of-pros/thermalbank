import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/primitives";
import { fmtCo2, fmtEnergy, fmtUsd } from "@/lib/format";
import type { EnergyBalance } from "@/types";

interface EnergyPathwayDiagramProps {
  balance: EnergyBalance;
  isMock?: boolean;
}

export function EnergyPathwayDiagram({ balance, isMock = false }: EnergyPathwayDiagramProps) {
  return (
    <Card className="overflow-hidden border-[#d9d4c7] bg-[#fcfbf8]">
      <CardHeader className="flex flex-wrap flex-row items-start justify-between gap-2 space-y-0 border-b border-[#e5e0d5] bg-[#f7f5f0]/70">
        <div>
          <p className="font-mono-tech text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#0f766e]">
            Conservation-Verified Energy Pathway
          </p>
          <CardTitle className="mt-0.5 text-lg text-[#1c1f24]">
            Industrial Waste-Heat Conversion Network (kWh)
          </CardTitle>
          <CardDescription>
            Exact EnergyBalance distribution from SimulationResult (conservation residual:{" "}
            {balance.conservation_residual_kwh.toFixed(2)} kWh)
          </CardDescription>
        </div>
        <div className="flex items-center gap-2">
          {isMock && <Badge tone="amber">Simulated / Mock</Badge>}
          <Badge tone={balance.is_balanced ? "green" : "amber"}>
            {balance.is_balanced ? "Balanced" : "Residual Warning"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-6">
        <div className="w-full overflow-x-auto">
          <svg
            viewBox="0 0 920 320"
            className="min-w-[680px] w-full"
            role="img"
            aria-label="Animated industrial waste-heat energy pathway diagram"
          >
            {/* Animated Flow Paths */}
            {/* Waste Heat -> Recoverable */}
            <path
              d="M 190 160 L 285 160"
              fill="none"
              stroke="#ea580c"
              strokeWidth="4"
              className="tb-svg-flow"
            />
            {/* Waste Heat -> Unrecoverable */}
            <path
              d="M 110 205 L 110 260 L 285 260"
              fill="none"
              stroke="#94a3b8"
              strokeWidth="2.5"
              strokeDasharray="4 4"
            />

            {/* Recoverable -> Internal Reuse */}
            <path
              d="M 465 135 C 520 135, 520 55, 585 55"
              fill="none"
              stroke="#15803d"
              strokeWidth="3.5"
              className="tb-svg-flow"
            />
            {/* Recoverable -> Inter-Factory Transfer */}
            <path
              d="M 465 152 C 525 152, 525 125, 585 125"
              fill="none"
              stroke="#0f766e"
              strokeWidth="3.5"
              className="tb-svg-flow"
            />
            {/* Recoverable -> Thermal Storage */}
            <path
              d="M 465 168 C 525 168, 525 195, 585 195"
              fill="none"
              stroke="#0284c7"
              strokeWidth="3.5"
              className="tb-svg-flow"
            />
            {/* Recoverable -> ORC Unit */}
            <path
              d="M 465 185 C 520 185, 520 265, 585 265"
              fill="none"
              stroke="#ea580c"
              strokeWidth="3.5"
              className="tb-svg-flow"
            />

            {/* ORC -> Electricity & Rejected Heat */}
            <path
              d="M 755 255 L 800 220"
              fill="none"
              stroke="#15803d"
              strokeWidth="3"
              className="tb-svg-flow"
            />
            <path
              d="M 755 275 L 800 290"
              fill="none"
              stroke="#dc2626"
              strokeWidth="2.5"
              strokeDasharray="5 4"
            />

            {/* Node 1: Waste Heat Source */}
            <g transform="translate(20, 115)">
              <rect width="170" height="90" rx="8" fill="#1c1f24" stroke="#ea580c" strokeWidth="1.5" />
              <text x="14" y="26" fill="#fdba74" fontSize="10" fontFamily="JetBrains Mono, monospace">
                01 · WASTE HEAT
              </text>
              <text x="14" y="50" fill="#ffffff" fontSize="18" fontWeight="700" fontFamily="Space Grotesk, sans-serif">
                {fmtEnergy(balance.total_waste_heat_kwh)}
              </text>
              <text x="14" y="72" fill="#94a3b8" fontSize="10.5">
                Total Industrial Output
              </text>
            </g>

            {/* Unrecoverable */}
            <g transform="translate(285, 232)">
              <rect width="180" height="54" rx="6" fill="#eceae4" stroke="#cbd5e1" />
              <text x="12" y="21" fill="#475569" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                UNRECOVERABLE
              </text>
              <text x="12" y="40" fill="#1c1f24" fontSize="13" fontWeight="600">
                {fmtEnergy(balance.unrecoverable_heat_kwh)}
              </text>
            </g>

            {/* Node 2: Recoverable Heat & Heat Exchanger */}
            <g transform="translate(285, 110)">
              <rect width="180" height="98" rx="8" fill="#fcfbf8" stroke="#0f766e" strokeWidth="2" />
              <text x="14" y="26" fill="#0f766e" fontSize="10" fontFamily="JetBrains Mono, monospace">
                02 · RECOVERABLE
              </text>
              <text x="14" y="52" fill="#1c1f24" fontSize="19" fontWeight="700" fontFamily="Space Grotesk, sans-serif">
                {fmtEnergy(balance.total_recoverable_heat_kwh)}
              </text>
              <text x="14" y="74" fill="#64748b" fontSize="10.5">
                Heat Exchanger Pool
              </text>
            </g>

            {/* Node 3A: Internal Reuse */}
            <g transform="translate(585, 22)">
              <rect width="170" height="58" rx="6" fill="#f0fdf4" stroke="#15803d" strokeWidth="1.5" />
              <text x="12" y="20" fill="#15803d" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                INTERNAL REUSE
              </text>
              <text x="12" y="42" fill="#14532d" fontSize="14" fontWeight="700">
                {fmtEnergy(balance.internal_reuse_kwh)}
              </text>
            </g>

            {/* Node 3B: Inter-Factory Transfer */}
            <g transform="translate(585, 92)">
              <rect width="170" height="62" rx="6" fill="#f0fdfa" stroke="#0f766e" strokeWidth="1.5" />
              <text x="12" y="20" fill="#0f766e" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                TRANSFERRED (DELIV.)
              </text>
              <text x="12" y="40" fill="#134e4a" fontSize="14" fontWeight="700">
                {fmtEnergy(balance.transferred_heat_delivered_kwh)}
              </text>
              <text x="12" y="54" fill="#64748b" fontSize="9.5">
                Loss: {fmtEnergy(balance.transfer_losses_kwh)}
              </text>
            </g>

            {/* Node 3C: Thermal Storage */}
            <g transform="translate(585, 166)">
              <rect width="170" height="62" rx="6" fill="#f0f9ff" stroke="#0284c7" strokeWidth="1.5" />
              <text x="12" y="20" fill="#0284c7" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                THERMAL STORAGE
              </text>
              <text x="12" y="40" fill="#0c4a6e" fontSize="14" fontWeight="700">
                Chg {fmtEnergy(balance.storage_charged_kwh)}
              </text>
              <text x="12" y="54" fill="#64748b" fontSize="9.5">
                Disch: {fmtEnergy(balance.storage_discharged_kwh)}
              </text>
            </g>

            {/* Node 3D: ORC Input */}
            <g transform="translate(585, 240)">
              <rect width="170" height="58" rx="6" fill="#fff7ed" stroke="#ea580c" strokeWidth="1.5" />
              <text x="12" y="20" fill="#ea580c" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                ORC THERMAL INPUT
              </text>
              <text x="12" y="42" fill="#7c2d12" fontSize="14" fontWeight="700">
                {fmtEnergy(balance.orc_thermal_input_kwh)}
              </text>
            </g>

            {/* Final Outputs: Electricity + Rejected */}
            <g transform="translate(800, 188)">
              <rect width="108" height="54" rx="6" fill="#15803d" />
              <text x="10" y="20" fill="#bbf7d0" fontSize="9" fontFamily="JetBrains Mono, monospace">
                ELECTRICITY
              </text>
              <text x="10" y="40" fill="#ffffff" fontSize="13" fontWeight="700">
                {fmtEnergy(balance.electricity_generated_kwh)}
              </text>
            </g>

            <g transform="translate(800, 260)">
              <rect width="108" height="48" rx="6" fill="#fef2f2" stroke="#fca5a5" />
              <text x="10" y="18" fill="#b91c1c" fontSize="9" fontFamily="JetBrains Mono, monospace">
                REJECTED
              </text>
              <text x="10" y="36" fill="#7f1d1d" fontSize="12" fontWeight="700">
                {fmtEnergy(balance.rejected_heat_kwh)}
              </text>
            </g>
          </svg>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#e5e0d5] pt-3 text-xs text-slate-600">
          <span>
            Net Environmental & Financial Impact:{" "}
            <strong className="text-[#15803d]">{fmtCo2(balance.co2_avoided_kg)} avoided</strong> ·{" "}
            <strong className="text-[#0f766e]">{fmtUsd(balance.energy_savings_usd)} saved</strong>
          </span>
          <span className="font-mono-tech text-[11px] text-slate-500">
            Source: SimulationResult.energy_balance
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
