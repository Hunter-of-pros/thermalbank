import { Flame, RotateCcw, Thermometer, X, ZoomIn, ZoomOut } from "lucide-react";
import * as React from "react";
import { Badge } from "@/components/ui/primitives";
import { fmtEnergy, fmtNumber, fmtPct, fmtPower, fmtTemp } from "@/lib/format";
import { cn, humanize } from "@/lib/utils";
import type {
  Factory,
  HeatAllocation,
  HeatDemand,
  HeatMatchCandidate,
  HeatSource,
} from "@/types";

interface HeatNetworkGraphProps {
  factories: Factory[];
  sources: HeatSource[];
  demands: HeatDemand[];
  matches: HeatMatchCandidate[];
  allocations: HeatAllocation[];
  isMatching?: boolean;
  isOptimizing?: boolean;
}

type SelectedItem =
  | { kind: "source"; item: HeatSource }
  | { kind: "demand"; item: HeatDemand }
  | null;

export function HeatNetworkGraph({
  factories,
  sources,
  demands,
  matches,
  allocations,
  isMatching = false,
  isOptimizing = false,
}: HeatNetworkGraphProps) {
  const [zoom, setZoom] = React.useState(1);
  const [hoveredId, setHoveredId] = React.useState<string | null>(null);
  const [selected, setSelected] = React.useState<SelectedItem>(null);

  const factoryMap = React.useMemo(
    () => new Map(factories.map((f) => [f.id, f])),
    [factories],
  );

  const activeSources = React.useMemo(() => sources.filter((s) => s.is_active), [sources]);
  const activeDemands = React.useMemo(() => demands.filter((d) => d.is_active), [demands]);

  const rowCount = Math.max(activeSources.length, activeDemands.length, 3);
  const svgHeight = Math.max(380, rowCount * 88 + 60);

  const sourcePositions = React.useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    const step = (svgHeight - 80) / Math.max(1, activeSources.length);
    activeSources.forEach((s, idx) => {
      map.set(s.id, { x: 210, y: 55 + idx * step + step / 2 });
    });
    return map;
  }, [activeSources, svgHeight]);

  const demandPositions = React.useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    const step = (svgHeight - 80) / Math.max(1, activeDemands.length);
    activeDemands.forEach((d, idx) => {
      map.set(d.id, { x: 710, y: 55 + idx * step + step / 2 });
    });
    return map;
  }, [activeDemands, svgHeight]);

  const activeNodeId =
    hoveredId ??
    (selected?.kind === "source"
      ? selected.item.id
      : selected?.kind === "demand"
        ? selected.item.id
        : null);

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-lg border border-[#d9d4c7] bg-[#fcfbf8]">
        {/* Network Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e0d5] bg-[#f7f5f0]/80 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] text-slate-700">
              <span className="h-2.5 w-2.5 rounded-full bg-[#ea580c]" />
              Heat Sources ({activeSources.length})
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] text-slate-700">
              <span className="h-2.5 w-2.5 rounded-full bg-[#0284c7]" />
              Heat Demands ({activeDemands.length})
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] text-slate-700">
              <span className="h-0.5 w-4 border-t-2 border-dashed border-[#0284c7]" />
              Potential Match ({matches.length})
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] text-slate-700">
              <span className="h-0.5 w-4 bg-[#15803d]" />
              Optimized Allocation ({allocations.length})
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out network"
              className="rounded border border-[#d5cfc2] bg-white p-1.5 text-slate-600 hover:text-[#1c1f24]"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="px-1.5 font-mono-tech text-[11px] text-slate-600">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in network"
              className="rounded border border-[#d5cfc2] bg-white p-1.5 text-slate-600 hover:text-[#1c1f24]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setSelected(null);
              }}
              aria-label="Reset network view"
              className="ml-1 inline-flex items-center gap-1 rounded border border-[#d5cfc2] bg-white px-2 py-1 font-mono-tech text-[11px] text-slate-600 hover:text-[#1c1f24]"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          </div>
        </div>

        {/* Interactive SVG Energy Network */}
        <div className="relative w-full overflow-x-auto p-3">
          {(isMatching || isOptimizing) && (
            <div className="mb-2 flex items-center gap-2 rounded-md border border-[#0f766e]/30 bg-[#f0fdfa] px-3 py-1.5 font-mono-tech text-xs text-[#0f766e]">
              <span className="h-2 w-2 animate-ping rounded-full bg-[#0f766e]" />
              {isMatching
                ? "Evaluating thermodynamic temperature approach & distance constraints..."
                : "Running constrained allocation optimizer..."}
            </div>
          )}

          <svg
            viewBox={`0 0 920 ${svgHeight}`}
            style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }}
            className="min-w-[700px] w-full transition-transform duration-200"
            role="img"
            aria-label="Interactive source-to-demand thermal energy network"
          >
            {/* Central Heat Exchanger Routing Spine */}
            <line
              x1="460"
              y1="30"
              x2="460"
              y2={svgHeight - 30}
              stroke="#e5e0d5"
              strokeWidth="2"
              strokeDasharray="6 6"
            />
            <rect x="405" y="12" width="110" height="22" rx="4" fill="#1c1f24" />
            <text
              x="460"
              y="26"
              textAnchor="middle"
              fill="#f7f5f0"
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
            >
              EXCHANGER BUS
            </text>

            {/* Potential Match Curves (Dashed Electric Blue) */}
            {matches.map((m) => {
              const sPos = sourcePositions.get(m.source_id);
              const dPos = demandPositions.get(m.demand_id);
              if (!sPos || !dPos) return null;
              const isHighlighted =
                !activeNodeId ||
                activeNodeId === m.source_id ||
                activeNodeId === m.demand_id;

              return (
                <path
                  key={`match-${m.source_id}-${m.demand_id}`}
                  d={`M ${sPos.x} ${sPos.y} C 380 ${sPos.y}, 540 ${dPos.y}, ${dPos.x} ${dPos.y}`}
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth={isHighlighted ? 2.5 : 1.5}
                  opacity={isHighlighted ? 0.8 : 0.2}
                  className="tb-svg-flow"
                />
              );
            })}

            {/* Confirmed / Optimized Allocation Curves (Solid Forest Green) */}
            {allocations.map((a) => {
              const sPos = sourcePositions.get(a.source_id);
              const dPos = a.target_id ? demandPositions.get(a.target_id) : null;
              if (!sPos || !dPos) return null;
              const isHighlighted =
                !activeNodeId ||
                activeNodeId === a.source_id ||
                activeNodeId === a.target_id;

              return (
                <g key={`alloc-${a.id}`}>
                  <path
                    d={`M ${sPos.x} ${sPos.y} C 390 ${sPos.y - 12}, 530 ${dPos.y - 12}, ${dPos.x} ${dPos.y}`}
                    fill="none"
                    stroke="#15803d"
                    strokeWidth={isHighlighted ? 4 : 2}
                    opacity={isHighlighted ? 0.95 : 0.25}
                  />
                  <circle
                    cx={(sPos.x + dPos.x) / 2}
                    cy={(sPos.y + dPos.y) / 2 - 6}
                    r="16"
                    fill="#15803d"
                  />
                  <text
                    x={(sPos.x + dPos.x) / 2}
                    y={(sPos.y + dPos.y) / 2 - 3}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="8.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {fmtNumber(a.allocated_power_kw, 0)}kW
                  </text>
                </g>
              );
            })}

            {/* Heat Source Nodes (Left) */}
            {activeSources.map((s) => {
              const pos = sourcePositions.get(s.id);
              if (!pos) return null;
              const isSel = selected?.kind === "source" && selected.item.id === s.id;
              const isHov = hoveredId === s.id;

              return (
                <g
                  key={s.id}
                  transform={`translate(20, ${pos.y - 30})`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredId(s.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => setSelected(isSel ? null : { kind: "source", item: s })}
                >
                  <rect
                    width="190"
                    height="60"
                    rx="7"
                    fill={isSel ? "#fff7ed" : "#fcfbf8"}
                    stroke={isSel || isHov ? "#ea580c" : "#d5cfc2"}
                    strokeWidth={isSel ? 2.5 : 1.5}
                  />
                  <text
                    x="12"
                    y="20"
                    fill="#1c1f24"
                    fontSize="11"
                    fontWeight="600"
                    fontFamily="Space Grotesk, sans-serif"
                  >
                    {s.name.replace(" (Simulated)", "").slice(0, 23)}
                  </text>
                  <text
                    x="12"
                    y="38"
                    fill="#ea580c"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {fmtPower(s.recoverable_power_kw)} · {fmtTemp(s.temperature_c)}
                  </text>
                  <text x="12" y="52" fill="#64748b" fontSize="9">
                    {factoryMap.get(s.factory_id)?.name.replace(" (Simulated)", "") ?? ""}
                  </text>
                </g>
              );
            })}

            {/* Heat Demand Nodes (Right) */}
            {activeDemands.map((d) => {
              const pos = demandPositions.get(d.id);
              if (!pos) return null;
              const isSel = selected?.kind === "demand" && selected.item.id === d.id;
              const isHov = hoveredId === d.id;

              return (
                <g
                  key={d.id}
                  transform={`translate(710, ${pos.y - 30})`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredId(d.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => setSelected(isSel ? null : { kind: "demand", item: d })}
                >
                  <rect
                    width="190"
                    height="60"
                    rx="7"
                    fill={isSel ? "#f0f9ff" : "#fcfbf8"}
                    stroke={isSel || isHov ? "#0284c7" : "#d5cfc2"}
                    strokeWidth={isSel ? 2.5 : 1.5}
                  />
                  <text
                    x="12"
                    y="20"
                    fill="#1c1f24"
                    fontSize="11"
                    fontWeight="600"
                    fontFamily="Space Grotesk, sans-serif"
                  >
                    {d.name.replace(" (Simulated)", "").slice(0, 23)}
                  </text>
                  <text
                    x="12"
                    y="38"
                    fill="#0284c7"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {fmtPower(d.required_power_kw)} · {fmtTemp(d.required_temperature_c)}
                  </text>
                  <text x="12" y="52" fill="#64748b" fontSize="9">
                    {factoryMap.get(d.factory_id)?.name.replace(" (Simulated)", "") ?? ""}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Selected Node Inspector Panel */}
      {selected && (
        <div className="rounded-lg border border-[#d5cfc2] bg-[#fcfbf8] p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              {selected.kind === "source" ? (
                <Flame className="h-4 w-4 text-[#ea580c]" />
              ) : (
                <Thermometer className="h-4 w-4 text-[#0284c7]" />
              )}
              <div>
                <Badge tone={selected.kind === "source" ? "amber" : "blue"}>
                  {selected.kind === "source" ? "Heat Source" : "Heat Demand"}
                </Badge>
                <h4 className="mt-1 font-display text-sm font-semibold text-[#1c1f24]">
                  {selected.item.name}
                </h4>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              aria-label="Close node inspector"
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {selected.kind === "source" ? (
            <div className="mt-3 grid gap-3 sm:grid-cols-4 text-xs">
              <div>
                <span className="text-slate-500">Type:</span>{" "}
                <strong>{humanize(selected.item.source_type)}</strong>
              </div>
              <div>
                <span className="text-slate-500">Thermal Power:</span>{" "}
                <strong>{fmtPower(selected.item.thermal_power_kw)}</strong>
              </div>
              <div>
                <span className="text-slate-500">Recoverable:</span>{" "}
                <strong className="text-[#15803d]">
                  {fmtPower(selected.item.recoverable_power_kw)}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Temperature:</span>{" "}
                <strong>{fmtTemp(selected.item.temperature_c)}</strong>
              </div>
            </div>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-4 text-xs">
              <div>
                <span className="text-slate-500">Process:</span>{" "}
                <strong>{humanize(selected.item.process_type)}</strong>
              </div>
              <div>
                <span className="text-slate-500">Required Power:</span>{" "}
                <strong className="text-[#0284c7]">
                  {fmtPower(selected.item.required_power_kw)}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Required Temp:</span>{" "}
                <strong>{fmtTemp(selected.item.required_temperature_c)}</strong>
              </div>
              <div>
                <span className="text-slate-500">Priority:</span>{" "}
                <strong>P{selected.item.priority}</strong>
              </div>
            </div>
          )}

          {allocations.length > 0 && (
            <div className="mt-3 border-t border-[#e5e0d5] pt-2 text-xs text-slate-600">
              {allocations
                .filter(
                  (a) =>
                    a.source_id === selected.item.id || a.target_id === selected.item.id,
                )
                .map((a) => (
                  <p key={a.id} className="font-mono-tech">
                    Allocated: {fmtPower(a.allocated_power_kw)} ({fmtEnergy(a.allocated_energy_kwh)}) ·
                    Loss: {fmtPower(a.transfer_loss_kw)} · Score: {fmtPct(a.priority_score * 100, 0)}
                  </p>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
