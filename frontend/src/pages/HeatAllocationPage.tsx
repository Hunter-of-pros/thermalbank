import { ArrowRight, GitCompareArrows, Play, Sparkles } from "lucide-react";
import * as React from "react";
import { useNavigate } from "react-router-dom";
import { HeatNetworkGraph } from "@/components/charts/HeatNetworkGraph";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/StateViews";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Badge, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApi } from "@/hooks/useApi";
import { fmtEnergy, fmtNumber, fmtPct, fmtPower, fmtTemp } from "@/lib/format";
import { humanize } from "@/lib/utils";
import { api, isMockMode } from "@/services";
import type {
  AIMatchResult,
  AIOptimizeRequest,
  AIOptimizeResult,
  Factory,
  HeatDemand,
  HeatSource,
  OptimizationMode,
  SimulationSettings,
} from "@/types";

const DEFAULT_SETTINGS: SimulationSettings = {
  duration_hours: 24,
  timestep_hours: 1,
  ambient_temp_c: 28,
  internal_reuse_priority_pct: 100,
  pipe_loss_per_100m_pct: 1.5,
  min_temp_approach_c: 15,
  electricity_price_usd_per_kwh: 0.12,
  fuel_price_usd_per_kwh_thermal: 0.05,
  co2_emission_factor_kg_per_kwh_thermal: 0.22,
  co2_emission_factor_kg_per_kwh_electric: 0.45,
  optimization_mode: "cost_minimization",
};

const OBJECTIVES: AIOptimizeRequest["objective"][] = [
  "maximize_savings",
  "minimize_co2",
  "maximize_heat_recovery",
];

const OPT_MODES: OptimizationMode[] = [
  "rule_based",
  "cost_minimization",
  "co2_minimization",
  "exergy_maximization",
];

export function HeatAllocationPage() {
  const navigate = useNavigate();
  const { data: park, isLoading: loadingPark, error: parkError, refetch } = useApi(async () => {
    const factories = await api.listFactories();
    const [sourceLists, demandLists] = await Promise.all([
      Promise.all(factories.map((f) => api.listHeatSources(f.id))),
      Promise.all(factories.map((f) => api.listHeatDemands(f.id))),
    ]);
    return { factories, sources: sourceLists.flat(), demands: demandLists.flat() };
  }, []);

  // Match Heat state
  const [minTempApproach, setMinTempApproach] = React.useState("15");
  const [maxDistance, setMaxDistance] = React.useState("500");
  const [pipeLossPct, setPipeLossPct] = React.useState("1.5");
  const [matchLoading, setMatchLoading] = React.useState(false);
  const [matchError, setMatchError] = React.useState<string | null>(null);
  const [matchResult, setMatchResult] = React.useState<AIMatchResult | null>(null);

  // Optimize Allocation state
  const [objective, setObjective] = React.useState<AIOptimizeRequest["objective"]>("maximize_savings");
  const [optMode, setOptMode] = React.useState<OptimizationMode>("cost_minimization");
  const [durationHours, setDurationHours] = React.useState(String(DEFAULT_SETTINGS.duration_hours));
  const [optLoading, setOptLoading] = React.useState(false);
  const [optError, setOptError] = React.useState<string | null>(null);
  const [optResult, setOptResult] = React.useState<AIOptimizeResult | null>(null);

  const factoryMap = React.useMemo(() => {
    const m = new Map<string, Factory>();
    park?.factories.forEach((f) => m.set(f.id, f));
    return m;
  }, [park]);

  const sourceMap = React.useMemo(() => {
    const m = new Map<string, HeatSource>();
    park?.sources.forEach((s) => m.set(s.id, s));
    return m;
  }, [park]);

  const demandMap = React.useMemo(() => {
    const m = new Map<string, HeatDemand>();
    park?.demands.forEach((d) => m.set(d.id, d));
    return m;
  }, [park]);

  const parseFinite = (raw: string): number | null => {
    if (raw.trim() === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  };

  const handleMatchHeat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (matchLoading) return;
    const approach = parseFinite(minTempApproach);
    const dist = parseFinite(maxDistance);
    const loss = parseFinite(pipeLossPct);
    if (approach === null || approach < 1 || approach > 100) {
      setMatchError("Min temperature approach must be between 1 and 100 °C.");
      return;
    }
    if (dist === null || dist <= 0) {
      setMatchError("Max distance must be greater than 0 m.");
      return;
    }
    if (loss === null || loss < 0 || loss > 25) {
      setMatchError("Pipe loss per 100m must be between 0 and 25%.");
      return;
    }

    setMatchLoading(true);
    setMatchError(null);
    try {
      const res = await api.matchHeat({
        min_temp_approach_c: approach,
        max_distance_m: dist,
        pipe_loss_per_100m_pct: loss,
      });
      setMatchResult(res);
    } catch (err) {
      setMatchError(err instanceof Error ? err.message : "Failed to run heat matching.");
    } finally {
      setMatchLoading(false);
    }
  };

  const handleOptimize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (optLoading) return;
    const dur = parseFinite(durationHours);
    if (dur === null || dur <= 0 || dur > 8760) {
      setOptError("Duration must be > 0 and <= 8760 hours.");
      return;
    }

    setOptLoading(true);
    setOptError(null);
    try {
      const res = await api.optimizeAllocation({
        objective,
        simulation_settings: {
          ...DEFAULT_SETTINGS,
          duration_hours: dur,
          optimization_mode: optMode,
        },
      });
      setOptResult(res);
    } catch (err) {
      setOptError(err instanceof Error ? err.message : "Failed to optimize allocation.");
    } finally {
      setOptLoading(false);
    }
  };

  const handleSendToSimulation = () => {
    if (!optResult || optResult.allocations.length === 0) return;
    navigate("/simulation", { state: { ai_allocations: optResult.allocations } });
  };

  if (loadingPark) return <LoadingState rows={4} />;
  if (parkError || !park) return <ErrorState message={parkError ?? "Unable to load park."} onRetry={refetch} />;

  return (
    <div className="space-y-8">
      {/* Editorial Introduction */}
      <section className="flex flex-wrap items-end justify-between gap-4 border-b border-[#dcd6c8] pb-6">
        <div className="max-w-2xl space-y-2">
          <div className="flex items-center gap-2">
            {isMockMode && <Badge tone="amber">Mock AI Engine</Badge>}
            <span className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#0f766e]">
              Interactive Energy Network
            </span>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#1c1f24] sm:text-4xl">
            CONNECTING HEAT.
            <br />
            <span className="text-[#0f766e]">UNLOCKING VALUE.</span>
          </h1>
          <p className="text-sm text-slate-600">
            Explore waste-heat sources, match compatible industrial demands, and optimize constrained thermal allocations before sending them to the simulation engine.
          </p>
        </div>

        <Button
          type="button"
          disabled={!optResult || optResult.allocations.length === 0}
          onClick={handleSendToSimulation}
        >
          Send to Simulation
          <ArrowRight className="h-4 w-4" />
        </Button>
      </section>

      {/* Interactive Energy Network Graph */}
      <HeatNetworkGraph
        factories={park.factories}
        sources={park.sources}
        demands={park.demands}
        matches={matchResult?.matches ?? []}
        allocations={optResult?.allocations ?? []}
        isMatching={matchLoading}
        isOptimizing={optLoading}
      />

      {/* Section 1: Match Heat */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GitCompareArrows className="h-4 w-4 text-[#0f766e]" />
            Match Heat Sources & Demands (Potential Matches)
          </CardTitle>
          <CardDescription>
            Evaluate feasible thermal pairings using temperature approach, distance, and pipe loss constraints
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleMatchHeat} className="grid gap-4 sm:grid-cols-4 sm:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="m-approach">Min Temp Approach (°C)</Label>
              <Input
                id="m-approach"
                type="number"
                step="any"
                value={minTempApproach}
                onChange={(e) => setMinTempApproach(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-dist">Max Distance (m)</Label>
              <Input
                id="m-dist"
                type="number"
                step="any"
                value={maxDistance}
                onChange={(e) => setMaxDistance(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="m-loss">Pipe Loss / 100m (%)</Label>
              <Input
                id="m-loss"
                type="number"
                step="any"
                value={pipeLossPct}
                onChange={(e) => setPipeLossPct(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={matchLoading}>
              <Play className="h-4 w-4" />
              {matchLoading ? "Matching..." : "Run Heat Match"}
            </Button>
          </form>

          {matchError && <ErrorState message={matchError} />}

          {matchResult && (
            matchResult.matches.length === 0 ? (
              <EmptyState
                title="No feasible matches found"
                description="Try relaxing the temperature approach or maximum distance."
              />
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>Source</TH>
                    <TH>Target Demand</TH>
                    <TH>Feasible Power</TH>
                    <TH>Distance</TH>
                    <TH>Temp Margin</TH>
                    <TH>Est. Loss</TH>
                    <TH>Match Score</TH>
                  </TR>
                </THead>
                <TBody>
                  {matchResult.matches.map((m) => (
                    <TR key={`${m.source_id}-${m.demand_id}`}>
                      <TD>
                        <p className="font-medium text-slate-900">
                          {sourceMap.get(m.source_id)?.name ?? m.source_id}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {factoryMap.get(m.source_factory_id)?.name ?? m.source_factory_id}
                        </p>
                      </TD>
                      <TD>
                        <p className="font-medium text-slate-900">
                          {demandMap.get(m.demand_id)?.name ?? m.demand_id}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {factoryMap.get(m.destination_factory_id)?.name ?? m.destination_factory_id}
                        </p>
                      </TD>
                      <TD className="font-medium text-[#15803d]">{fmtPower(m.feasible_power_kw)}</TD>
                      <TD>{fmtNumber(m.distance_m)} m</TD>
                      <TD>{fmtTemp(m.temp_margin_c)}</TD>
                      <TD>{fmtPct(m.estimated_loss_pct)}</TD>
                      <TD>
                        <Badge tone="blue">{fmtPct(m.match_score * 100, 0)}</Badge>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )
          )}
        </CardContent>
      </Card>

      {/* Section 2: Optimize Allocation */}
      <Card>
        <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#15803d]" />
              Optimize Heat Allocation
            </CardTitle>
            <CardDescription>
              Generate constrained allocation proposals and send them to the simulation engine
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            disabled={!optResult || optResult.allocations.length === 0}
            onClick={handleSendToSimulation}
          >
            Send to Simulation
            <ArrowRight className="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleOptimize} className="grid gap-4 sm:grid-cols-4 sm:items-end">
            <div className="space-y-1.5">
              <Label>Objective</Label>
              <Select
                value={objective}
                onValueChange={(v) => setObjective(v as AIOptimizeRequest["objective"])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OBJECTIVES.map((o) => (
                    <SelectItem key={o} value={o}>
                      {humanize(o)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Optimization Mode</Label>
              <Select value={optMode} onValueChange={(v) => setOptMode(v as OptimizationMode)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OPT_MODES.map((m) => (
                    <SelectItem key={m} value={m}>
                      {humanize(m)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="opt-dur">Duration (hours)</Label>
              <Input
                id="opt-dur"
                type="number"
                step="any"
                value={durationHours}
                onChange={(e) => setDurationHours(e.target.value)}
              />
            </div>

            <Button type="submit" disabled={optLoading}>
              <Sparkles className="h-4 w-4" />
              {optLoading ? "Optimizing..." : "Optimize Allocation"}
            </Button>
          </form>

          {optError && <ErrorState message={optError} />}

          {optResult && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <Badge tone="green">Solver: {humanize(optResult.solver_status)}</Badge>
                <span>Objective Value: {fmtNumber(optResult.objective_value, 1)}</span>
                <span>Allocations: {optResult.allocations.length}</span>
              </div>

              {optResult.allocations.length === 0 ? (
                <EmptyState
                  title="No allocations generated"
                  description="The optimizer returned zero allocations for the current configuration."
                />
              ) : (
                <Table>
                  <THead>
                    <TR>
                      <TH>Source</TH>
                      <TH>Target</TH>
                      <TH>Power</TH>
                      <TH>Energy</TH>
                      <TH>Source → Delivered</TH>
                      <TH>Loss</TH>
                      <TH>Priority</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {optResult.allocations.map((a) => (
                      <TR key={a.id}>
                        <TD>
                          <p className="font-medium text-slate-900">
                            {sourceMap.get(a.source_id)?.name ?? a.source_id}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {factoryMap.get(a.source_factory_id)?.name ?? a.source_factory_id}
                          </p>
                        </TD>
                        <TD>
                          <Badge tone="teal">{humanize(a.target_type)}</Badge>
                          {a.target_id && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {demandMap.get(a.target_id)?.name ?? a.target_id}
                            </p>
                          )}
                        </TD>
                        <TD className="font-medium text-[#15803d]">{fmtPower(a.allocated_power_kw)}</TD>
                        <TD>{fmtEnergy(a.allocated_energy_kwh)}</TD>
                        <TD className="text-xs">
                          {fmtTemp(a.source_temp_c)} → {fmtTemp(a.delivered_temp_c)}
                        </TD>
                        <TD>{fmtPower(a.transfer_loss_kw)}</TD>
                        <TD>{fmtNumber(a.priority_score, 1)}</TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
