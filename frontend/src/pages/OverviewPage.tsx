import { Activity, Clock, Flame, Gauge, Recycle, Sparkles } from "lucide-react";
import * as React from "react";
import { HeatGenerationChart } from "@/components/charts/HeatGenerationChart";
import { HeatUtilizationChart } from "@/components/charts/HeatUtilizationChart";
import { KpiCard } from "@/components/common/KpiCard";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/StateViews";
import { DigitalTwinPanel } from "@/components/twin/DigitalTwinPanel";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { useApi } from "@/hooks/useApi";
import { fmtCo2, fmtDateTime, fmtEnergy, fmtPct, fmtPower, fmtUsd } from "@/lib/format";
import { humanize } from "@/lib/utils";
import { api, isMockMode } from "@/services";
import type { Factory, HeatDemand, HeatSource, Recommendation, SimulationResult } from "@/types";

interface OverviewBundle {
  factories: Factory[];
  sources: HeatSource[];
  demands: HeatDemand[];
  simulation: SimulationResult | null;
  recommendations: Recommendation[];
}

async function fetchOverviewData(): Promise<OverviewBundle> {
  const factories = await api.listFactories();
  const [sourceLists, demandLists, recommendations, simulation] = await Promise.all([
    Promise.all(factories.map((f) => api.listHeatSources(f.id))),
    Promise.all(factories.map((f) => api.listHeatDemands(f.id))),
    api.listRecommendations(),
    api.getSimulation("latest").catch(() => null),
  ]);

  return {
    factories,
    sources: sourceLists.flat(),
    demands: demandLists.flat(),
    simulation,
    recommendations,
  };
}

export function OverviewPage() {
  const { data, isLoading, error, refetch } = useApi(fetchOverviewData, []);
  const [selectedFactoryId, setSelectedFactoryId] = React.useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <LoadingState rows={4} />
        <LoadingState rows={4} />
      </div>
    );
  }

  if (error || !data) {
    return <ErrorState message={error ?? "Unable to load overview data."} onRetry={refetch} />;
  }

  const { factories, sources, demands, simulation, recommendations } = data;

  const activeSources = sources.filter((s) => s.is_active);
  const activeDemands = demands.filter((d) => d.is_active);
  const totalHeatGeneratedKw = activeSources.reduce((sum, s) => sum + s.thermal_power_kw, 0);
  const recoverableHeatKw = activeSources.reduce((sum, s) => sum + s.recoverable_power_kw, 0);
  const heatReusedKw = activeDemands.reduce((sum, d) => sum + d.required_power_kw, 0);
  const recoveryEfficiencyPct =
    totalHeatGeneratedKw > 0 ? (recoverableHeatKw / totalHeatGeneratedKw) * 100 : 0;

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Industrial Park Overview</h2>
          <p className="text-sm text-muted-foreground">
            Waste-heat generation, recovery efficiency, and park-wide utilization
          </p>
        </div>
        <Badge tone={isMockMode ? "neutral" : "green"}>
          <Activity className="h-3 w-3" />
          {isMockMode ? "Sample & Mock Data" : "Live API"}
        </Badge>
      </div>

      {/* 1. KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Heat Generated"
          value={fmtPower(totalHeatGeneratedKw)}
          subtitle={`${activeSources.length} active heat sources`}
          icon={Flame}
          tone="teal"
        />
        <KpiCard
          label="Recoverable Waste Heat"
          value={fmtPower(recoverableHeatKw)}
          subtitle="Available for reuse, storage & ORC"
          icon={Recycle}
          tone="green"
        />
        <KpiCard
          label="Heat Reused"
          value={fmtPower(heatReusedKw)}
          subtitle={`${activeDemands.length} active process demands`}
          icon={Activity}
          tone="teal"
        />
        <KpiCard
          label="Heat Recovery Efficiency"
          value={fmtPct(recoveryEfficiencyPct)}
          subtitle="Recoverable / Total generated"
          icon={Gauge}
          tone="green"
        />
      </div>

      {/* 2. Energy Analytics Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <HeatGenerationChart data={factoryChartData} />
        {simulation ? (
          <HeatUtilizationChart series={simulation.timestep_series} isMock={isMockMode} />
        ) : (
          <EmptyState
            title="No simulation series"
            description="Run a simulation to view 24-hour heat recovery and utilization."
          />
        )}
      </div>

      {/* 3. Digital Twin + Factory Overview */}
      <div className="grid gap-6 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <DigitalTwinPanel
            visualization={simulation?.visualization ?? null}
            selectedFactoryId={selectedFactoryId}
            onSelectFactory={setSelectedFactoryId}
            isLoading={false}
          />
        </div>

        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Registered Factories</CardTitle>
            <CardDescription>Click a factory to highlight it in the 3D twin</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {factories.length === 0 ? (
              <div className="p-5">
                <EmptyState title="No factories" description="Add a factory to begin." />
              </div>
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>Factory</TH>
                    <TH>Heat Gen</TH>
                    <TH>Status</TH>
                  </TR>
                </THead>
                <TBody>
                  {factories.map((f) => {
                    const genKw = sources
                      .filter((s) => s.factory_id === f.id && s.is_active)
                      .reduce((sum, s) => sum + s.thermal_power_kw, 0);
                    const isSelected = selectedFactoryId === f.id;
                    return (
                      <TR
                        key={f.id}
                        onClick={() => setSelectedFactoryId(isSelected ? null : f.id)}
                        className={isSelected ? "cursor-pointer bg-teal-50/70" : "cursor-pointer"}
                      >
                        <TD>
                          <p className="font-medium text-slate-900">
                            {f.name.replace(" (Simulated)", "")}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {humanize(f.factory_type)} · {humanize(f.role)}
                          </p>
                        </TD>
                        <TD className="text-sm text-slate-700">
                          {genKw > 0 ? fmtPower(genKw) : "—"}
                        </TD>
                        <TD>
                          <Badge tone={f.is_active ? "green" : "neutral"}>
                            {f.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 4. Recent Activity + AI Recommendations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-teal-600" />
              Recent Activity
            </CardTitle>
            <CardDescription>
              Latest timestamps from registered park entities and simulation runs
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-3 rounded-md border bg-slate-50/60 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">{ev.label}</p>
                  <p className="text-xs text-muted-foreground">{ev.detail}</p>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground tabular">
                  {fmtDateTime(ev.timestamp)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-teal-600" />
                AI Recommendations
              </CardTitle>
              <CardDescription>
                Optimization opportunities from the recommendation service
              </CardDescription>
            </div>
            {isMockMode && <Badge tone="amber">Simulated / Mock</Badge>}
          </CardHeader>
          <CardContent className="space-y-3">
            {recommendations.length === 0 ? (
              <EmptyState
                title="No recommendations"
                description="Run an optimization or simulation to generate recommendations."
              />
            ) : (
              recommendations.map((rec) => (
                <div key={rec.id} className="rounded-md border bg-white p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-slate-900">{rec.title}</p>
                    <Badge tone={rec.severity === "opportunity" ? "teal" : "blue"}>
                      {humanize(rec.severity)}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{rec.description}</p>
                  <div className="mt-2.5 flex flex-wrap gap-3 text-xs font-medium text-emerald-700 tabular">
                    <span>+{fmtEnergy(rec.estimated_heat_recovery_kwh)}</span>
                    <span>{fmtUsd(rec.estimated_cost_savings_usd)}/yr</span>
                    <span>-{fmtCo2(rec.estimated_co2_reduction_kg)}</span>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
