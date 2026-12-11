import samplePark from "@shared/sample-data/industrial-park.json";
import {
  ArrowRightLeft,
  BarChart3,
  BatteryCharging,
  CheckCircle2,
  DollarSign,
  Flame,
  Leaf,
  Play,
  Recycle,
  Search,
  ThermometerSnowflake,
  Zap,
} from "lucide-react";
import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EnergyBalanceChart } from "@/components/charts/EnergyBalanceChart";
import { EnergyPathwayDiagram } from "@/components/charts/EnergyPathwayDiagram";
import { TimestepTrendsChart } from "@/components/charts/TimestepTrendsChart";
import { KpiCard } from "@/components/common/KpiCard";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/StateViews";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Badge, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApi } from "@/hooks/useApi";
import {
  fmtCo2,
  fmtDateTime,
  fmtEnergy,
  fmtNumber,
  fmtPct,
  fmtPower,
  fmtUsd,
} from "@/lib/format";
import { humanize } from "@/lib/utils";
import { api, isMockMode } from "@/services";
import type {
  Factory,
  FactoryType,
  HeatDemand,
  HeatSource,
  SimulationRequest,
  SimulationResult,
  SimulationSettings,
} from "@/types";

const MOCK_BASELINE_SIMULATION_ID = "99999999-9999-4999-8999-999999999901";
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const DEFAULT_SIM_REQUEST = samplePark.default_simulation_request as {
  scenario_name: string;
  settings: SimulationSettings;
};

const FACTORY_TYPES: FactoryType[] = ["cement", "steel", "textile", "food_processing"];

interface ParkInventory {
  factories: Factory[];
  sources: HeatSource[];
  demands: HeatDemand[];
}

async function fetchParkInventory(): Promise<ParkInventory> {
  const factories = await api.listFactories();
  const [sourceLists, demandLists] = await Promise.all([
    Promise.all(factories.map((f) => api.listHeatSources(f.id))),
    Promise.all(factories.map((f) => api.listHeatDemands(f.id))),
  ]);
  return {
    factories,
    sources: sourceLists.flat(),
    demands: demandLists.flat(),
  };
}

export function AnalyticsPage() {
  const {
    data: park,
    isLoading: loadingPark,
    error: parkError,
    refetch: refetchPark,
  } = useApi(fetchParkInventory, []);

  // Simulation lookup & execution state
  const [simIdInput, setSimIdInput] = React.useState(
    isMockMode ? MOCK_BASELINE_SIMULATION_ID : "",
  );
  const [simIdValidationError, setSimIdValidationError] = React.useState<string | null>(null);
  const [scopedFactoryIds, setScopedFactoryIds] = React.useState<string[]>([]);
  const [simulation, setSimulation] = React.useState<SimulationResult | null>(null);
  const [loadingSim, setLoadingSim] = React.useState(false);
  const [simError, setSimError] = React.useState<string | null>(null);
  const [lastSimAction, setLastSimAction] = React.useState<(() => Promise<void>) | null>(null);

  // Factory capacity section filters
  const [industryFilter, setIndustryFilter] = React.useState<string>("all");
  const [factoryFilter, setFactoryFilter] = React.useState<string>("all");

  const loadSimulationById = React.useCallback(async (targetId: string) => {
    setLoadingSim(true);
    setSimError(null);
    setLastSimAction(() => () => loadSimulationById(targetId));
    try {
      const res = await api.getSimulation(targetId);
      setSimulation(res);
    } catch (err) {
      setSimError(err instanceof Error ? err.message : "Failed to load simulation analytics.");
    } finally {
      setLoadingSim(false);
    }
  }, []);

  // Auto-load mock baseline UUID ONLY when in mock mode (never send "latest")
  React.useEffect(() => {
    if (isMockMode) {
      void loadSimulationById(MOCK_BASELINE_SIMULATION_ID);
    }
  }, [loadSimulationById]);

  const handleLookupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loadingSim) return;
    const trimmed = simIdInput.trim();
    if (!UUID_REGEX.test(trimmed)) {
      setSimIdValidationError("Enter a valid simulation UUID (e.g. xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx).");
      return;
    }
    setSimIdValidationError(null);
    await loadSimulationById(trimmed);
  };

  const runBaselineSimulation = async () => {
    if (loadingSim) return;
    const requestPayload: SimulationRequest = {
      scenario_name:
        scopedFactoryIds.length > 0
          ? `Analytics Baseline (${scopedFactoryIds.length} Selected Factories)`
          : DEFAULT_SIM_REQUEST.scenario_name,
      factory_ids: scopedFactoryIds.length > 0 ? scopedFactoryIds : null,
      settings: DEFAULT_SIM_REQUEST.settings,
      include_visualization: false,
    };

    setLoadingSim(true);
    setSimError(null);
    setSimIdValidationError(null);
    setLastSimAction(() => runBaselineSimulation);
    try {
      const res = await api.runSimulation(requestPayload);
      setSimulation(res);
      setSimIdInput(res.simulation_id);
    } catch (err) {
      setSimError(err instanceof Error ? err.message : "Failed to run baseline simulation.");
    } finally {
      setLoadingSim(false);
    }
  };

  const toggleScopedFactory = (factoryId: string) => {
    setScopedFactoryIds((prev) =>
      prev.includes(factoryId) ? prev.filter((id) => id !== factoryId) : [...prev, factoryId],
    );
  };

  const filteredCapacityRows = React.useMemo(() => {
    if (!park) return [];
    return park.factories
      .filter((f) => {
        if (industryFilter !== "all" && f.factory_type !== industryFilter) return false;
        if (factoryFilter !== "all" && f.id !== factoryFilter) return false;
        return true;
      })
      .map((f) => {
        const activeSources = park.sources.filter((s) => s.factory_id === f.id && s.is_active);
        const activeDemands = park.demands.filter((d) => d.factory_id === f.id && d.is_active);
        return {
          factory: f,
          shortName: f.name.replace(" (Simulated)", ""),
          thermal_power_kw: activeSources.reduce((sum, s) => sum + s.thermal_power_kw, 0),
          recoverable_power_kw: activeSources.reduce((sum, s) => sum + s.recoverable_power_kw, 0),
          required_power_kw: activeDemands.reduce((sum, d) => sum + d.required_power_kw, 0),
        };
      });
  }, [park, industryFilter, factoryFilter]);

  if (loadingPark) return <LoadingState rows={5} />;
  if (parkError || !park) {
    return <ErrorState message={parkError ?? "Unable to load park analytics data."} onRetry={refetchPark} />;
  }

  const eb = simulation?.energy_balance ?? null;

  return (
    <div className="space-y-8">
      <section className="border-b border-[#dcd6c8] pb-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <div className="flex items-center gap-2">
              {isMockMode && <Badge tone="amber">Mock Analytics Data</Badge>}
              <span className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#15803d]">
                Industrial Energy Intelligence
              </span>
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#1c1f24] sm:text-4xl">
              MEASURE THE IMPACT.
              <br />
              <span className="text-[#15803d]">UNDERSTAND THE ENERGY.</span>
            </h1>
            <p className="text-sm text-slate-600">
              Simulation energy balances (kWh), hourly utilization trends, and installed factory thermal capacities (kW).
            </p>
          </div>
        </div>
      </section>

      {/* Simulation Controls */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-teal-600" />
            Simulation Analytics Source
          </CardTitle>
          <CardDescription>
            Load an existing simulation by UUID or run a baseline simulation (optionally scoped to selected factories)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleLookupSubmit} className="flex flex-wrap items-end gap-3" noValidate>
            <div className="min-w-[280px] flex-1 space-y-1.5">
              <Label htmlFor="an-sim-id">Simulation UUID</Label>
              <Input
                id="an-sim-id"
                value={simIdInput}
                onChange={(e) => setSimIdInput(e.target.value)}
                placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                aria-invalid={Boolean(simIdValidationError)}
              />
            </div>
            <Button type="submit" variant="outline" disabled={loadingSim}>
              <Search className="h-4 w-4" />
              {loadingSim ? "Loading..." : "Load Simulation"}
            </Button>
            <Button type="button" onClick={runBaselineSimulation} disabled={loadingSim}>
              <Play className="h-4 w-4" />
              {loadingSim ? "Running..." : "Run Baseline Simulation"}
            </Button>
          </form>
          {simIdValidationError && (
            <p className="text-xs text-rose-600">{simIdValidationError}</p>
          )}

          {park.factories.length > 0 && (
            <div className="space-y-1.5 border-t pt-3">
              <Label>
                Optional Factory Scope for &ldquo;Run Baseline Simulation&rdquo; (leave unchecked for entire park)
              </Label>
              <div className="flex flex-wrap gap-2">
                {park.factories.map((f) => {
                  const selected = scopedFactoryIds.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => toggleScopedFactory(f.id)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                        selected
                          ? "border-teal-600 bg-teal-50 text-teal-800"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {f.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Simulation Analytics Results */}
      {loadingSim ? (
        <LoadingState rows={4} />
      ) : simError ? (
        <ErrorState
          message={simError}
          onRetry={lastSimAction ? () => void lastSimAction() : undefined}
        />
      ) : !simulation || !eb ? (
        <EmptyState
          title="No simulation loaded for energy analytics"
          description="Enter a valid simulation UUID above or click Run Baseline Simulation to inspect energy balance pathways, hourly trends, storage, and ORC summaries."
        />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">{simulation.scenario_name}</p>
              <p className="text-xs text-muted-foreground">
                Simulation ID: {simulation.simulation_id} · Created {fmtDateTime(simulation.created_at)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone={eb.is_balanced ? "green" : "amber"}>
                <CheckCircle2 className="h-3 w-3" />
                {eb.is_balanced ? "Energy Balanced" : "Residual Warning"} (
                {fmtNumber(eb.conservation_residual_kwh, 1)} kWh)
              </Badge>
              <Badge tone={simulation.status === "completed" ? "teal" : "red"}>
                {humanize(simulation.status)}
              </Badge>
            </div>
          </div>

          {/* 1. Summary Metrics (8 KPI Cards) */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Total Waste Heat"
              value={fmtEnergy(eb.total_waste_heat_kwh)}
              subtitle={`${fmtNumber(eb.total_waste_heat_kwh, 0)} kWh over ${simulation.settings.duration_hours}h`}
              icon={Flame}
              tone="slate"
            />
            <KpiCard
              label="Recoverable Heat"
              value={fmtEnergy(eb.total_recoverable_heat_kwh)}
              subtitle={`${fmtNumber(eb.total_recoverable_heat_kwh, 0)} kWh recoverable`}
              icon={Recycle}
              tone="teal"
            />
            <KpiCard
              label="Internal Reuse"
              value={fmtEnergy(eb.internal_reuse_kwh)}
              subtitle={`${fmtNumber(eb.internal_reuse_kwh, 0)} kWh reused on-site`}
              icon={Flame}
              tone="green"
            />
            <KpiCard
              label="Delivered Transferred Heat"
              value={fmtEnergy(eb.transferred_heat_delivered_kwh)}
              subtitle={`Sent: ${fmtEnergy(eb.transferred_heat_sent_kwh)} · Losses: ${fmtEnergy(eb.transfer_losses_kwh)}`}
              icon={ArrowRightLeft}
              tone="teal"
            />
            <KpiCard
              label="Rejected Heat"
              value={fmtEnergy(eb.rejected_heat_kwh)}
              subtitle={`${fmtNumber(eb.rejected_heat_kwh, 0)} kWh rejected to ambient`}
              icon={ThermometerSnowflake}
              tone="slate"
            />
            <KpiCard
              label="Electricity Generated"
              value={fmtEnergy(eb.electricity_generated_kwh)}
              subtitle={`ORC thermal input: ${fmtEnergy(eb.orc_thermal_input_kwh)}`}
              icon={Zap}
              tone="green"
            />
            <KpiCard
              label="Energy Savings"
              value={fmtUsd(eb.energy_savings_usd)}
              subtitle="Simulated scenario fuel & electricity savings"
              icon={DollarSign}
              tone="teal"
            />
            <KpiCard
              label="CO₂ Avoided"
              value={fmtCo2(eb.co2_avoided_kg)}
              subtitle={`${fmtNumber(eb.co2_avoided_kg, 0)} kg CO₂ avoided`}
              icon={Leaf}
              tone="green"
            />
          </div>

          {/* Animated Energy Pathway Diagram */}
          <EnergyPathwayDiagram balance={eb} isMock={isMockMode} />

          {/* 2. Energy Balance Pathways Bar Chart */}
          <EnergyBalanceChart balance={eb} isMock={isMockMode} />

          {/* 3. Timestep Trends (kWh and separate % SoC chart) */}
          <TimestepTrendsChart series={simulation.timestep_series} isMock={isMockMode} />

          {/* 5. Storage & ORC Summaries */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BatteryCharging className="h-4 w-4 text-teal-600" />
                  Thermal Storage Simulation Summary
                </CardTitle>
                <CardDescription>Storage ID: {simulation.storage_state.storage_id}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Final Fill Percentage</span>
                  <span className="font-medium text-teal-700 tabular">
                    {fmtPct(simulation.storage_state.fill_pct)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Initial Energy</span>
                  <span className="tabular">
                    {fmtEnergy(simulation.storage_state.initial_energy_kwh)} (
                    {fmtNumber(simulation.storage_state.initial_energy_kwh, 0)} kWh)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Final Energy</span>
                  <span className="tabular">
                    {fmtEnergy(simulation.storage_state.final_energy_kwh)} (
                    {fmtNumber(simulation.storage_state.final_energy_kwh, 0)} kWh)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Charged / Discharged</span>
                  <span className="tabular">
                    {fmtEnergy(simulation.storage_state.total_charged_kwh)} /{" "}
                    {fmtEnergy(simulation.storage_state.total_discharged_kwh)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Storage Losses</span>
                  <span className="tabular">
                    {fmtEnergy(simulation.storage_state.total_losses_kwh)}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-teal-600" />
                  ORC Electricity Simulation Summary
                </CardTitle>
                <CardDescription>ORC ID: {simulation.orc_state.orc_id}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Operating Status</span>
                  <Badge
                    tone={simulation.orc_state.operating_status === "generating" ? "green" : "neutral"}
                  >
                    {humanize(simulation.orc_state.operating_status)}
                  </Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Thermal Input</span>
                  <span className="tabular">
                    {fmtEnergy(simulation.orc_state.thermal_input_kwh)} (
                    {fmtNumber(simulation.orc_state.thermal_input_kwh, 0)} kWh)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Net Electricity Generated</span>
                  <span className="font-medium text-emerald-700 tabular">
                    {fmtEnergy(simulation.orc_state.net_electricity_kwh)} (
                    {fmtNumber(simulation.orc_state.net_electricity_kwh, 0)} kWh)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Condenser Rejected Heat</span>
                  <span className="tabular">
                    {fmtEnergy(simulation.orc_state.rejected_heat_kwh)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Average Electrical Efficiency</span>
                  <span className="tabular">
                    {fmtPct(simulation.orc_state.average_efficiency_pct)}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* 4. Factory Installed Capacity & Process Demand (kW) */}
      <Card>
        <CardHeader>
          <CardTitle>Factory Installed Thermal Capacity & Process Demand (kW)</CardTitle>
          <CardDescription>
            Rated thermal power capacities (kW) of active heat sources and demands per facility (represents installed power rating, not cumulative generated energy)
          </CardDescription>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Industry Type</Label>
              <Select value={industryFilter} onValueChange={setIndustryFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Industry Types</SelectItem>
                  {FACTORY_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {humanize(t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label>Factory</Label>
              <Select value={factoryFilter} onValueChange={setFactoryFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Factories</SelectItem>
                  {park.factories.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {filteredCapacityRows.length === 0 ? (
            <EmptyState
              title="No factories match selected filters"
              description="Reset the industry or factory filter to view installed thermal capacities."
            />
          ) : (
            <>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={filteredCapacityRows}
                    margin={{ top: 8, right: 16, left: 4, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="shortName"
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      tickLine={false}
                      axisLine={false}
                      unit=" kW"
                    />
                    <Tooltip
                      formatter={(value: number, name: string) => [
                        `${fmtNumber(value, 0)} kW`,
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
                    <Bar
                      dataKey="thermal_power_kw"
                      name="Installed Source Power (kW)"
                      fill="#94a3b8"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="recoverable_power_kw"
                      name="Installed Recoverable Power (kW)"
                      fill="#0d9488"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="required_power_kw"
                      name="Installed Required Demand (kW)"
                      fill="#0284c7"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <Table>
                <THead>
                  <TR>
                    <TH>Factory</TH>
                    <TH>Industry & Role</TH>
                    <TH>Installed Source Power</TH>
                    <TH>Installed Recoverable</TH>
                    <TH>Installed Demand</TH>
                  </TR>
                </THead>
                <TBody>
                  {filteredCapacityRows.map((row) => (
                    <TR key={row.factory.id}>
                      <TD className="font-medium text-slate-900">{row.factory.name}</TD>
                      <TD className="text-xs text-muted-foreground">
                        {humanize(row.factory.factory_type)} · {humanize(row.factory.role)}
                      </TD>
                      <TD>{fmtPower(row.thermal_power_kw)}</TD>
                      <TD className="font-medium text-teal-700">
                        {fmtPower(row.recoverable_power_kw)}
                      </TD>
                      <TD className="font-medium text-sky-700">
                        {fmtPower(row.required_power_kw)}
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
