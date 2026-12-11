import {
  BatteryCharging,
  CheckCircle2,
  Cpu,
  DollarSign,
  Flame,
  GitCompare,
  Leaf,
  Zap,
} from "lucide-react";
import * as React from "react";
import { useLocation } from "react-router-dom";
import { EnergyBalanceChart } from "@/components/charts/EnergyBalanceChart";
import { EnergyPathwayDiagram } from "@/components/charts/EnergyPathwayDiagram";
import { TimestepTrendsChart } from "@/components/charts/TimestepTrendsChart";
import { KpiCard } from "@/components/common/KpiCard";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/StateViews";
import { SimulationForm } from "@/components/forms/SimulationForm";
import { StaggerItem } from "@/components/motion/MotionPrimitives";
import { DigitalTwinPanel } from "@/components/twin/DigitalTwinPanel";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Badge, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { useApi } from "@/hooks/useApi";
import { fmtCo2, fmtEnergy, fmtNumber, fmtPct, fmtPower, fmtTemp, fmtUsd } from "@/lib/format";
import { humanize } from "@/lib/utils";
import { api, isMockMode } from "@/services";
import type {
  Factory,
  HeatAllocation,
  SimulationCompareResult,
  SimulationRequest,
  SimulationResult,
} from "@/types";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface RouterState {
  ai_allocations?: HeatAllocation[];
}

export function SimulationPage() {
  const location = useLocation();
  const state = (location.state as RouterState | null) ?? null;
  const initialAllocations = Array.isArray(state?.ai_allocations) ? state.ai_allocations : null;

  const [aiAllocations, setAiAllocations] = React.useState<HeatAllocation[] | null>(
    initialAllocations,
  );
  const { data: factories, isLoading: loadingFactories, error: factoriesError, refetch } = useApi(
    () => api.listFactories(),
    [],
  );

  const [isRunning, setIsRunning] = React.useState(false);
  const [runError, setRunError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<SimulationResult | null>(null);
  const [selectedFactoryId, setSelectedFactoryId] = React.useState<string | null>(null);

  // Scenario comparison state
  const [candidateIdsInput, setCandidateIdsInput] = React.useState("");
  const [isComparing, setIsComparing] = React.useState(false);
  const [compareError, setCompareError] = React.useState<string | null>(null);
  const [compareResult, setCompareResult] = React.useState<SimulationCompareResult | null>(null);

  const factoryMap = React.useMemo(() => {
    const m = new Map<string, Factory>();
    factories?.forEach((f) => m.set(f.id, f));
    return m;
  }, [factories]);

  const handleRunSimulation = async (payload: SimulationRequest) => {
    setIsRunning(true);
    setRunError(null);
    try {
      const res = await api.runSimulation(payload);
      setResult(res);
    } catch (err) {
      setRunError(err instanceof Error ? err.message : "Simulation failed.");
    } finally {
      setIsRunning(false);
    }
  };

  const handleCompare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!result || isComparing) return;
    const ids = candidateIdsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (ids.length < 1 || ids.length > 5) {
      setCompareError("Enter 1 to 5 comma-separated simulation IDs to compare.");
      return;
    }
    if (ids.some((id) => !UUID_REGEX.test(id))) {
      setCompareError("Every candidate simulation ID must be a valid UUID.");
      return;
    }

    setIsComparing(true);
    setCompareError(null);
    try {
      const cmp = await api.compareSimulations({
        baseline_simulation_id: result.simulation_id,
        candidate_simulation_ids: ids,
      });
      setCompareResult(cmp);
    } catch (err) {
      setCompareError(err instanceof Error ? err.message : "Comparison failed.");
    } finally {
      setIsComparing(false);
    }
  };

  if (loadingFactories) return <LoadingState rows={4} />;
  if (factoriesError || !factories) {
    return <ErrorState message={factoriesError ?? "Unable to load factories."} onRetry={refetch} />;
  }

  return (
    <div className="space-y-8">
      {/* Editorial Engineering Lab Hero */}
      <section className="border-b border-[#dcd6c8] pb-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <div className="flex items-center gap-2">
              {isMockMode && <Badge tone="amber">Mock Simulation Engine</Badge>}
              <span className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#0f766e]">
                Engineering Simulation Laboratory
              </span>
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#1c1f24] sm:text-4xl">
              SIMULATE THE FUTURE.
              <br />
              <span className="text-[#0f766e]">OPTIMIZE THE ENERGY.</span>
            </h1>
            <p className="text-sm text-slate-600">
              Configure thermodynamic boundary conditions, execute conservation-verified park simulations, and inspect 3D energy flows.
            </p>
          </div>
        </div>
      </section>

      {aiAllocations && aiAllocations.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#0f766e]/35 bg-[#f0fdfa] px-4 py-3 text-sm text-[#134e4a]">
          <span>
            <strong>{aiAllocations.length} AI-optimized allocations</strong> loaded from Heat
            Allocation. They will be passed as <code>ai_allocations</code>.
          </span>
          <Button variant="outline" size="sm" onClick={() => setAiAllocations(null)}>
            Clear AI Allocations
          </Button>
        </div>
      )}

      <SimulationForm
        factories={factories}
        aiAllocations={aiAllocations}
        isSubmitting={isRunning}
        submitError={runError}
        onSubmit={handleRunSimulation}
      />

      {isRunning && (
        <div className="flex items-center gap-3 rounded-lg border border-[#0f766e]/30 bg-[#f0fdfa] p-4 font-mono-tech text-xs text-[#0f766e]">
          <Cpu className="h-4 w-4 animate-spin" />
          <span>Executing thermodynamic simulation and energy conservation solver...</span>
        </div>
      )}

      {result && (
        <div className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#d5cfc2] bg-[#fcfbf8] px-4 py-3">
            <div>
              <p className="font-display text-base font-semibold text-[#1c1f24]">
                {result.scenario_name}
              </p>
              <p className="font-mono-tech text-xs text-slate-500">
                Simulation ID: {result.simulation_id}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone={result.energy_balance.is_balanced ? "green" : "amber"}>
                <CheckCircle2 className="h-3 w-3" />
                {result.energy_balance.is_balanced ? "Energy Balanced" : "Unbalanced"}
              </Badge>
              <Badge tone={result.status === "completed" ? "teal" : "red"}>
                {humanize(result.status)}
              </Badge>
            </div>
          </div>

          {/* A. Energy Balance KPIs */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StaggerItem index={0}>
              <KpiCard
                label="Recoverable Heat"
                value={fmtEnergy(result.energy_balance.total_recoverable_heat_kwh)}
                subtitle={`Internal reuse: ${fmtEnergy(result.energy_balance.internal_reuse_kwh)}`}
                icon={Flame}
                tone="amber"
              />
            </StaggerItem>
            <StaggerItem index={1}>
              <KpiCard
                label="ORC Electricity Generated"
                value={fmtEnergy(result.energy_balance.electricity_generated_kwh)}
                subtitle={`Thermal input: ${fmtEnergy(result.energy_balance.orc_thermal_input_kwh)}`}
                icon={Zap}
                tone="green"
              />
            </StaggerItem>
            <StaggerItem index={2}>
              <KpiCard
                label="Estimated Cost Savings"
                value={fmtUsd(result.energy_balance.energy_savings_usd)}
                subtitle={`Residual: ${fmtNumber(result.energy_balance.conservation_residual_kwh, 1)} kWh`}
                icon={DollarSign}
                tone="teal"
              />
            </StaggerItem>
            <StaggerItem index={3}>
              <KpiCard
                label="CO₂ Avoided"
                value={fmtCo2(result.energy_balance.co2_avoided_kg)}
                subtitle={`Rejected: ${fmtEnergy(result.energy_balance.rejected_heat_kwh)}`}
                icon={Leaf}
                tone="green"
              />
            </StaggerItem>
          </div>

          {/* Animated Energy Pathway Diagram */}
          <EnergyPathwayDiagram balance={result.energy_balance} isMock={isMockMode} />

          {/* Energy Balance Pathways Bar Chart & Timestep Trends */}
          <EnergyBalanceChart balance={result.energy_balance} isMock={isMockMode} />
          <TimestepTrendsChart series={result.timestep_series} isMock={isMockMode} />

          {/* C & D. Storage & ORC Summaries */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BatteryCharging className="h-4 w-4 text-[#0284c7]" />
                  Thermal Storage Summary
                </CardTitle>
                <CardDescription>Storage ID: {result.storage_state.storage_id}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Final Fill Level</span>
                  <span className="font-medium text-[#0284c7] tabular">
                    {fmtPct(result.storage_state.fill_pct)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Initial → Final Energy</span>
                  <span className="font-medium tabular">
                    {fmtEnergy(result.storage_state.initial_energy_kwh)} →{" "}
                    {fmtEnergy(result.storage_state.final_energy_kwh)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Charged / Discharged</span>
                  <span className="tabular">
                    {fmtEnergy(result.storage_state.total_charged_kwh)} /{" "}
                    {fmtEnergy(result.storage_state.total_discharged_kwh)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Storage Losses</span>
                  <span className="tabular">{fmtEnergy(result.storage_state.total_losses_kwh)}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-[#15803d]" />
                  ORC Energy Summary
                </CardTitle>
                <CardDescription>ORC ID: {result.orc_state.orc_id}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Operating Status</span>
                  <Badge tone={result.orc_state.operating_status === "generating" ? "green" : "neutral"}>
                    {humanize(result.orc_state.operating_status)}
                  </Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Net Electricity</span>
                  <span className="font-medium text-[#15803d] tabular">
                    {fmtEnergy(result.orc_state.net_electricity_kwh)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Thermal Input</span>
                  <span className="tabular">{fmtEnergy(result.orc_state.thermal_input_kwh)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Average Efficiency</span>
                  <span className="tabular">{fmtPct(result.orc_state.average_efficiency_pct)}</span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* B. Heat Transfers Table */}
          <Card>
            <CardHeader>
              <CardTitle>Inter-Factory Heat Transfers ({result.transfers.length})</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {result.transfers.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    title="No inter-factory transfers"
                    description="This simulation run did not record inter-factory pipeline transfers."
                  />
                </div>
              ) : (
                <Table>
                  <THead>
                    <TR>
                      <TH>Source → Destination</TH>
                      <TH>Sent / Delivered (kW)</TH>
                      <TH>Pipe Loss</TH>
                      <TH>Delivered Energy</TH>
                      <TH>Temp (°C)</TH>
                      <TH>Status</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {result.transfers.map((t) => (
                      <TR key={t.id}>
                        <TD className="text-xs">
                          {factoryMap.get(t.source_factory_id)?.name ?? t.source_factory_id} →{" "}
                          {factoryMap.get(t.destination_factory_id)?.name ?? t.destination_factory_id}
                        </TD>
                        <TD>
                          {fmtPower(t.sent_power_kw)} / {fmtPower(t.delivered_power_kw)}
                        </TD>
                        <TD>{fmtPower(t.pipe_loss_kw)}</TD>
                        <TD>{fmtEnergy(t.delivered_energy_kwh)}</TD>
                        <TD className="text-xs">
                          {fmtTemp(t.supply_temp_c)} → {fmtTemp(t.delivery_temp_c)}
                        </TD>
                        <TD>
                          <Badge tone={t.status === "active" ? "green" : "neutral"}>
                            {humanize(t.status)}
                          </Badge>
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* F. Digital Twin */}
          <DigitalTwinPanel
            dark
            visualization={result.visualization ?? null}
            simulationResult={result}
            factories={factories}
            onSimulationComplete={setResult}
            selectedFactoryId={selectedFactoryId}
            onSelectFactory={(id) => setSelectedFactoryId(id || null)}
          />

          {/* Scenario Comparison */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <GitCompare className="h-4 w-4 text-[#0f766e]" />
                Compare Scenarios
              </CardTitle>
              <CardDescription>
                Compare the current simulation ({result.simulation_id}) against 1–5 candidate simulation IDs
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleCompare} className="flex flex-wrap items-end gap-3">
                <div className="min-w-[260px] flex-1 space-y-1.5">
                  <Label htmlFor="cmp-ids">Candidate Simulation IDs (comma-separated)</Label>
                  <Input
                    id="cmp-ids"
                    value={candidateIdsInput}
                    onChange={(e) => setCandidateIdsInput(e.target.value)}
                    placeholder="e.g. 99999999-9999-4999-8999-999999999901"
                  />
                </div>
                <Button type="submit" variant="outline" disabled={isComparing}>
                  {isComparing ? "Comparing..." : "Compare"}
                </Button>
              </form>

              {compareError && <ErrorState message={compareError} />}

              {compareResult && (
                compareResult.comparisons.length === 0 ? (
                  <EmptyState
                    title="No comparison deltas returned"
                    description="The comparison endpoint returned no candidate deltas."
                  />
                ) : (
                  <Table>
                    <THead>
                      <TR>
                        <TH>Scenario</TH>
                        <TH>Recovered Heat Delta</TH>
                        <TH>Electricity Delta</TH>
                        <TH>Savings Delta</TH>
                        <TH>CO₂ Avoided Delta</TH>
                      </TR>
                    </THead>
                    <TBody>
                      {compareResult.comparisons.map((c) => (
                        <TR key={c.simulation_id}>
                          <TD className="font-medium">{c.scenario_name}</TD>
                          <TD>{fmtEnergy(c.recovered_heat_delta_kwh)}</TD>
                          <TD>{fmtEnergy(c.electricity_delta_kwh)}</TD>
                          <TD>{fmtUsd(c.savings_delta_usd)}</TD>
                          <TD>{fmtCo2(c.co2_avoided_delta_kg)}</TD>
                        </TR>
                      ))}
                    </TBody>
                  </Table>
                )
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
