import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BatteryCharging,
  Clock,
  Flame,
  Gauge,
  Leaf,
  Play,
  Recycle,
  Sparkles,
  Zap,
} from "lucide-react";
import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import { EnergyPathwayDiagram } from "@/components/charts/EnergyPathwayDiagram";
import { HeatGenerationChart } from "@/components/charts/HeatGenerationChart";
import { HeatUtilizationChart } from "@/components/charts/HeatUtilizationChart";
import { KpiCard } from "@/components/common/KpiCard";
import { ErrorState, LoadingState } from "@/components/common/StateViews";
import { StaggerItem } from "@/components/motion/MotionPrimitives";
import { DigitalTwinPanel } from "@/components/twin/DigitalTwinPanel";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { useApi } from "@/hooks/useApi";
import {
  fmtCo2,
  fmtDateTime,
  fmtEnergy,
  fmtPct,
  fmtPower,
  fmtUsd,
} from "@/lib/format";
import { cn, humanize } from "@/lib/utils";
import { api, isMockMode } from "@/services";
import type {
  Factory,
  HealthResponse,
  HeatDemand,
  HeatSource,
  Recommendation,
  SimulationResult,
} from "@/types";

interface OverviewBundle {
  factories: Factory[];
  sources: HeatSource[];
  demands: HeatDemand[];
  simulation: SimulationResult | null;
  recommendations: Recommendation[];
  health: HealthResponse | null;
}

const MOCK_BASELINE_SIMULATION_ID = "99999999-9999-4999-8999-999999999901";

async function fetchOverviewData(): Promise<OverviewBundle> {
  const factories = await api.listFactories();
  const [sourceLists, demandLists, recommendations, simulation, health] =
    await Promise.all([
      Promise.all(factories.map((f) => api.listHeatSources(f.id))),
      Promise.all(factories.map((f) => api.listHeatDemands(f.id))),
      api.listRecommendations(),
      isMockMode
        ? api.getSimulation(MOCK_BASELINE_SIMULATION_ID).catch(() => null)
        : Promise.resolve(null),
      api.getHealth().catch(() => null),
    ]);

  return {
    factories,
    sources: sourceLists.flat(),
    demands: demandLists.flat(),
    simulation,
    recommendations,
    health,
  };
}

const STORY_STEPS = [
  {
    step: "01",
    title: "Waste Heat Source",
    desc: "High-grade kiln exhaust and EAF off-gas streams captured at 265–460 °C.",
    accent: "border-[#ea580c] text-[#ea580c]",
  },
  {
    step: "02",
    title: "Heat Recovery Opportunity",
    desc: "AI matching evaluates temperature approach, distance, and pipe loss.",
    accent: "border-[#0f766e] text-[#0f766e]",
  },
  {
    step: "03",
    title: "Heat Exchanger & Network",
    desc: "Recovered thermal power routed across insulated inter-factory pipelines.",
    accent: "border-[#0284c7] text-[#0284c7]",
  },
  {
    step: "04",
    title: "Industrial Heat Demand",
    desc: "Direct process heating for scrap preheating, dyeing, drying, and sterilization.",
    accent: "border-[#15803d] text-[#15803d]",
  },
  {
    step: "05",
    title: "Thermal Storage & ORC",
    desc: "Surplus heat buffered in molten-oil storage or converted to electricity via ORC.",
    accent: "border-[#1c1f24] text-[#1c1f24]",
  },
];

export function OverviewPage() {
  const navigate = useNavigate();
  const { data, isLoading, error, refetch } = useApi(fetchOverviewData, []);
  const [selectedFactoryId, setSelectedFactoryId] = React.useState<string | null>(null);
  const [liveSimulation, setLiveSimulation] = React.useState<SimulationResult | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <LoadingState rows={4} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        message={error ?? "Unable to load overview data."}
        onRetry={refetch}
      />
    );
  }

  const { factories, sources, demands, simulation: initialSimulation, recommendations, health } = data;
  const simulation = liveSimulation ?? initialSimulation;

  const activeSources = sources.filter((s) => s.is_active);
  const activeDemands = demands.filter((d) => d.is_active);
  const totalHeatGeneratedKw = activeSources.reduce(
    (sum, s) => sum + s.thermal_power_kw,
    0,
  );
  const recoverableHeatKw = activeSources.reduce(
    (sum, s) => sum + s.recoverable_power_kw,
    0,
  );
  const activeDemandKw = activeDemands.reduce(
    (sum, d) => sum + d.required_power_kw,
    0,
  );
  const recoveryEfficiencyPct =
    totalHeatGeneratedKw > 0
      ? (recoverableHeatKw / totalHeatGeneratedKw) * 100
      : 0;

  const factoryChartData = factories.map((f) => {
    const fSources = sources.filter((s) => s.factory_id === f.id && s.is_active);
    return {
      name: f.name.replace(" (Simulated)", ""),
      thermal_power_kw: fSources.reduce((s, x) => s + x.thermal_power_kw, 0),
      recoverable_power_kw: fSources.reduce((s, x) => s + x.recoverable_power_kw, 0),
    };
  });

  const recentEvents = [
    ...factories.map((f) => ({
      id: `fac-${f.id}`,
      label: f.name,
      detail: `${humanize(f.factory_type)} · ${humanize(f.role)}`,
      timestamp: f.updated_at,
    })),
    ...(simulation
      ? [
          {
            id: `sim-${simulation.simulation_id}`,
            label: simulation.scenario_name,
            detail: `Simulation ${simulation.status}`,
            timestamp: simulation.created_at,
          },
        ]
      : []),
  ]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 5);

  const eb = simulation?.energy_balance ?? null;

  return (
    <div className="min-w-0 space-y-10 overflow-x-hidden">
      {/* Editorial Hero Opening */}
      <section className="relative border-b border-[#dcd6c8] pb-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-3xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
            <Badge
              tone={isMockMode ? "amber" : "green"}
              className="font-mono-tech uppercase"
            >
              <Activity className="h-3 w-3" />
              {isMockMode ? "Simulated data · Not measured" : "Live Backend API"}
            </Badge>
              {health && (
                <Link
                  to="/settings"
                  className="inline-flex items-center gap-2 rounded-md border border-[#d5cfc2] bg-[#fcfbf8] px-2.5 py-0.5 font-mono-tech text-[11px] text-slate-700 hover:border-[#0f766e]"
                >
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      health.status === "healthy" ? "bg-[#15803d]" : "bg-[#ea580c]",
                    )}
                  />
                  API {humanize(health.status)} · DB {humanize(health.database)}
                </Link>
              )}
            </div>

            <h1 className="font-display text-4xl font-bold tracking-tight text-[#1c1f24] sm:text-5xl lg:text-[54px] lg:leading-[1.03]">
              INDUSTRIAL ENERGY.
              <br />
              <span className="text-[#0f766e]">REIMAGINED.</span>
            </h1>

            <p className="max-w-2xl text-base text-slate-600 sm:text-lg">
              Turning industrial waste heat into measurable energy opportunities.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button onClick={() => navigate("/simulation")}>
              <Play className="h-4 w-4" />
              Run Simulation
            </Button>
            <Button variant="outline" onClick={() => navigate("/heat-allocation")}>
              Explore Heat Network
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Floating KPI Telemetry Ribbon */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StaggerItem index={0}>
            <KpiCard
              label="Total Heat Generated"
              value={fmtPower(totalHeatGeneratedKw)}
              subtitle={`${activeSources.length} active heat sources`}
              icon={Flame}
              tone="amber"
            />
          </StaggerItem>
          <StaggerItem index={1}>
            <KpiCard
              label="Recoverable Waste Heat"
              value={fmtPower(recoverableHeatKw)}
              subtitle="Available for reuse, storage & ORC"
              icon={Recycle}
              tone="teal"
            />
          </StaggerItem>
          <StaggerItem index={2}>
            <KpiCard
              label="Heat Reused / Demand"
              value={fmtPower(activeDemandKw)}
              subtitle={`${activeDemands.length} active process demands`}
              icon={Activity}
              tone="cyan"
            />
          </StaggerItem>
          <StaggerItem index={3}>
            <KpiCard
              label="Recovery Efficiency"
              value={fmtPct(recoveryEfficiencyPct)}
              subtitle="Recoverable / Total generated"
              icon={Gauge}
              tone="green"
            />
          </StaggerItem>
          <StaggerItem index={4} className="sm:col-span-2 xl:col-span-1">
            <KpiCard
              label={eb ? "24h CO₂ & Savings" : "Simulation Impact"}
              value={eb ? fmtCo2(eb.co2_avoided_kg) : "Standby"}
              subtitle={
                eb
                  ? `${fmtUsd(eb.energy_savings_usd)} · ORC ${fmtEnergy(eb.electricity_generated_kwh)}`
                  : "Run simulation for kWh & CO₂"
              }
              icon={Leaf}
              tone="green"
            />
          </StaggerItem>
        </div>
      </section>

      {/* Signature 3D Industrial Park Command Experience */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0f766e]">
              Interactive 3D Spatial Twin
            </p>
            <h2 className="font-display text-2xl font-semibold text-[#1c1f24]">
              Industrial Eco-Park Infrastructure
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            Click any factory to focus camera, inspect thermal streams, or toggle rejected heat
          </p>
        </div>

        <DigitalTwinPanel
          dark
          visualization={simulation?.visualization ?? null}
          simulationResult={simulation}
          factories={factories}
          onSimulationComplete={setLiveSimulation}
          selectedFactoryId={selectedFactoryId}
          onSelectFactory={(id) => setSelectedFactoryId(id || null)}
          isLoading={false}
        />
      </section>

      {/* Scroll Storytelling: 5-Stage Waste-Heat Conversion Architecture */}
      <section className="space-y-4">
        <div>
          <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.14em] text-[#15803d]">
            System Architecture
          </p>
          <h2 className="font-display text-2xl font-semibold text-[#1c1f24]">
            From Exhaust Stream to Measurable Power
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {STORY_STEPS.map((item, idx) => (
            <StaggerItem key={item.step} index={idx}>
              <div className="flex h-full flex-col justify-between rounded-lg border border-[#dcd6c8] bg-[#fcfbf8] p-4 tb-card-elevation tb-card-interactive">
                <div>
                  <span
                    className={cn(
                      "inline-block border-b-2 pb-0.5 font-mono-tech text-xs font-bold",
                      item.accent,
                    )}
                  >
                    STEP {item.step}
                  </span>
                  <h3 className="mt-2.5 font-display text-sm font-semibold text-[#1c1f24]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {item.desc}
                  </p>
                </div>
              </div>
            </StaggerItem>
          ))}
        </div>
      </section>

      {/* Animated SVG Energy-Flow Pathway Diagram */}
      {eb && (
        <section>
          <EnergyPathwayDiagram balance={eb} isMock={isMockMode} />
        </section>
      )}

      {/* Telemetry Charts & Facility Roster */}
      <section className="grid gap-6 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <Tabs defaultValue="utilization">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-600">
                Park Thermal Telemetry
              </p>
              <TabsList>
                <TabsTrigger value="utilization" className="text-xs">
                  24h Utilization (kWh)
                </TabsTrigger>
                <TabsTrigger value="generation" className="text-xs">
                  Installed Generation (kW)
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="utilization" className="mt-0">
              {simulation ? (
                <HeatUtilizationChart
                  series={simulation.timestep_series}
                  isMock={isMockMode}
                />
              ) : (
                <Card className="p-8 text-center text-slate-500">
                  <p className="font-display text-sm font-semibold text-slate-900">
                    No 24-Hour Simulation Series Loaded
                  </p>
                  <p className="mt-1 text-xs">
                    Run a scenario in the Simulation workstation to populate hourly kWh utilization.
                  </p>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="generation" className="mt-0">
              <HeatGenerationChart data={factoryChartData} />
            </TabsContent>
          </Tabs>
        </div>

        {/* Registered Factories Roster */}
        <Card className="xl:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
            <div>
              <CardTitle>Registered Park Facilities</CardTitle>
              <CardDescription>
                Click a facility to focus the 3D viewport camera
              </CardDescription>
            </div>
            <Link
              to="/factories"
              className="inline-flex items-center gap-1 font-mono-tech text-xs text-[#0f766e] hover:underline"
            >
              Directory
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {factories.map((f) => {
              const genKw = sources
                .filter((s) => s.factory_id === f.id && s.is_active)
                .reduce((sum, s) => sum + s.thermal_power_kw, 0);
              const demKw = demands
                .filter((d) => d.factory_id === f.id && d.is_active)
                .reduce((sum, d) => sum + d.required_power_kw, 0);
              const isSelected = selectedFactoryId === f.id;

              return (
                <div
                  key={f.id}
                  onClick={() => setSelectedFactoryId(isSelected ? null : f.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedFactoryId(isSelected ? null : f.id);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-md border px-3.5 py-2.5 transition-all cursor-pointer",
                    isSelected
                      ? "border-[#0f766e] bg-[#f0fdfa]"
                      : "border-[#e5e0d5] bg-[#f7f5f0]/60 hover:border-[#0f766e]/40",
                  )}
                >
                  <div className="min-w-0">
                    <p className="font-display truncate text-sm font-semibold text-[#1c1f24]">
                      {f.name.replace(" (Simulated)", "")}
                    </p>
                    <p className="font-mono-tech text-[11px] text-slate-500">
                      {humanize(f.factory_type)} · {humanize(f.role)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5 text-right font-mono-tech text-xs">
                    <div>
                      {genKw > 0 && <p className="text-[#ea580c]">Out {fmtPower(genKw)}</p>}
                      {demKw > 0 && <p className="text-[#0284c7]">In {fmtPower(demKw)}</p>}
                    </div>
                    <span
                      className={cn(
                        "h-2 w-2 rounded-full",
                        f.is_active ? "bg-[#15803d]" : "bg-slate-400",
                      )}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </section>

      {/* AI Optimization Advisories & Recent Park Events */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#0f766e]" />
                AI Optimization Advisories
              </CardTitle>
              <CardDescription>
                Potential waste-heat recovery opportunities
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {isMockMode && <Badge tone="amber">Simulated data · Not measured</Badge>}
              {!isMockMode && (!simulation || health?.simulation_engine === "error") && (
                <Badge tone="amber">Simulation unavailable</Badge>
              )}
              <Link
                to="/ai-insights"
                className="inline-flex items-center gap-1 font-mono-tech text-xs text-[#0f766e] hover:underline"
              >
                Explore
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {recommendations.map((rec) => (
              <div
                key={rec.id}
                className="rounded-md border border-[#e5e0d5] bg-[#f7f5f0]/60 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-display text-sm font-semibold text-[#1c1f24]">
                    {rec.title}
                  </p>
                  <Badge tone="teal" className="shrink-0 font-mono-tech">
                    {humanize(rec.severity)}
                  </Badge>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {rec.description}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-3 font-mono-tech text-xs text-[#15803d] tabular">
                  <span>Est. +{fmtEnergy(rec.estimated_heat_recovery_kwh)}</span>
                  <span>{fmtUsd(rec.estimated_cost_savings_usd)}</span>
                  <span>-{fmtCo2(rec.estimated_co2_reduction_kg)}</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#0f766e]" />
              Recent Park Activity
            </CardTitle>
            <CardDescription>
              Actual timestamps from registered facilities and simulation runs
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {recentEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-3 rounded-md border border-[#e5e0d5] bg-[#f7f5f0]/60 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-[#1c1f24]">{ev.label}</p>
                  <p className="font-mono-tech text-[11px] text-slate-500">{ev.detail}</p>
                </div>
                <span className="shrink-0 font-mono-tech text-[11px] text-slate-500 tabular">
                  {fmtDateTime(ev.timestamp)}
                </span>
              </div>
            ))}
            <div className="flex items-center justify-between border-t border-[#e5e0d5] pt-2.5 text-xs">
              <span className="flex items-center gap-1.5 text-slate-500">
                <BatteryCharging className="h-3.5 w-3.5 text-[#0284c7]" />
                <Zap className="h-3.5 w-3.5 text-[#15803d]" />
                Storage & ORC Equipment Ready
              </span>
              <Link to="/analytics" className="font-mono-tech text-[#0f766e] hover:underline">
                Full Analytics →
              </Link>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
