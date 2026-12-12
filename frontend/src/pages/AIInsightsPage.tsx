import {
  AlertTriangle,
  ArrowRight,
  DollarSign,
  Factory as FactoryIcon,
  Flame,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import { ForecastChart } from "@/components/charts/ForecastChart";
import { KpiCard } from "@/components/common/KpiCard";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/StateViews";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Badge, type BadgeTone } from "@/components/ui/primitives";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApi } from "@/hooks/useApi";
import { fmtCo2, fmtDateTime, fmtEnergy, fmtNumber, fmtPct, fmtUsd } from "@/lib/format";
import { humanize } from "@/lib/utils";
import { api, isMockMode } from "@/services";
import type {
  AIForecastRequest,
  Factory,
  ForecastResult,
  HeatDemand,
  Recommendation,
  RecommendationCategory,
  RecommendationSeverity,
} from "@/types";

const CATEGORIES: RecommendationCategory[] = [
  "heat_matching",
  "storage_dispatch",
  "orc_operation",
  "maintenance",
  "efficiency_upgrade",
];

const SEVERITIES: RecommendationSeverity[] = ["critical", "warning", "opportunity", "info"];

const SEVERITY_TONES: Record<RecommendationSeverity, BadgeTone> = {
  critical: "red",
  warning: "amber",
  opportunity: "teal",
  info: "blue",
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALL_DEMANDS_VALUE = "__all__";

function getCategoryAction(rec: Recommendation): { label: string; to: string } {
  switch (rec.category) {
    case "heat_matching":
      return { label: "Review in Heat Allocation", to: "/heat-allocation" };
    case "storage_dispatch":
      return { label: "Review in Thermal Storage", to: "/thermal-storage" };
    case "orc_operation":
      return { label: "Review in ORC Energy", to: "/orc-energy" };
    case "maintenance":
    case "efficiency_upgrade": {
      const firstFactoryId = rec.affected_factory_ids[0];
      return firstFactoryId
        ? { label: "Inspect Affected Factory", to: `/factories/${firstFactoryId}` }
        : { label: "View Factories", to: "/factories" };
    }
  }
}

function formatActionValue(val: unknown): string {
  if (val === null || val === undefined) return "—";
  if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") {
    return String(val);
  }
  return JSON.stringify(val);
}

export function AIInsightsPage() {
  const navigate = useNavigate();

  // Park metadata (factories & demands)
  const {
    data: park,
    isLoading: loadingPark,
    error: parkError,
    refetch: refetchPark,
  } = useApi(async () => {
    const factories = await api.listFactories();
    const demandLists = await Promise.all(factories.map((f) => api.listHeatDemands(f.id)));
    return { factories, demands: demandLists.flat() };
  }, []);

  // Recommendations state & filters
  const [simIdInput, setSimIdInput] = React.useState("");
  const [appliedSimId, setAppliedSimId] = React.useState<string | undefined>(undefined);
  const [simIdFilterError, setSimIdFilterError] = React.useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = React.useState<string>("all");
  const [severityFilter, setSeverityFilter] = React.useState<string>("all");
  const [factoryFilter, setFactoryFilter] = React.useState<string>("all");

  const {
    data: recommendations,
    isLoading: loadingRecs,
    error: recsError,
    refetch: refetchRecs,
  } = useApi(() => api.listRecommendations(appliedSimId), [appliedSimId]);

  // Forecasting state
  const [forecastFactoryId, setForecastFactoryId] = React.useState("");
  const [forecastDemandId, setForecastDemandId] = React.useState(ALL_DEMANDS_VALUE);
  const [horizonHours, setHorizonHours] = React.useState("24");
  const [forecastFieldErrors, setForecastFieldErrors] = React.useState<{
    factory_id?: string;
    horizon_hours?: string;
  }>({});
  const [isForecasting, setIsForecasting] = React.useState(false);
  const [forecastError, setForecastError] = React.useState<string | null>(null);
  const [forecastResult, setForecastResult] = React.useState<ForecastResult | null>(null);
  const [lastForecastReq, setLastForecastReq] = React.useState<AIForecastRequest | null>(null);

  // Initialize default forecast factory once park loads
  React.useEffect(() => {
    if (!park || park.factories.length === 0 || forecastFactoryId) return;
    const factoryWithDemand = park.factories.find((f) =>
      park.demands.some((d) => d.factory_id === f.id),
    );
    setForecastFactoryId(factoryWithDemand?.id ?? park.factories[0].id);
  }, [park, forecastFactoryId]);

  const factoryMap = React.useMemo(() => {
    const m = new Map<string, Factory>();
    park?.factories.forEach((f) => m.set(f.id, f));
    return m;
  }, [park]);

  const demandMap = React.useMemo(() => {
    const m = new Map<string, HeatDemand>();
    park?.demands.forEach((d) => m.set(d.id, d));
    return m;
  }, [park]);

  const factoryDemands = React.useMemo(
    () => park?.demands.filter((d) => d.factory_id === forecastFactoryId) ?? [],
    [park, forecastFactoryId],
  );

  const filteredRecs = React.useMemo(() => {
    if (!recommendations) return [];
    return recommendations.filter((r) => {
      if (categoryFilter !== "all" && r.category !== categoryFilter) return false;
      if (severityFilter !== "all" && r.severity !== severityFilter) return false;
      if (factoryFilter !== "all" && !r.affected_factory_ids.includes(factoryFilter)) return false;
      return true;
    });
  }, [recommendations, categoryFilter, severityFilter, factoryFilter]);

  const handleApplySimFilter = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = simIdInput.trim();
    if (trimmed !== "" && !UUID_REGEX.test(trimmed)) {
      setSimIdFilterError("Simulation ID must be a valid UUID.");
      return;
    }
    setSimIdFilterError(null);
    setAppliedSimId(trimmed || undefined);
  };

  const handleClearSimFilter = () => {
    setSimIdInput("");
    setSimIdFilterError(null);
    setAppliedSimId(undefined);
  };

  const executeForecast = async (req: AIForecastRequest) => {
    if (isForecasting) return;
    setIsForecasting(true);
    setForecastError(null);
    setLastForecastReq(req);
    try {
      const res = await api.forecastHeatDemand(req);
      setForecastResult(res);
    } catch (err) {
      setForecastError(err instanceof Error ? err.message : "Failed to forecast heat demand.");
    } finally {
      setIsForecasting(false);
    }
  };

  const handleForecastSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isForecasting) return;

    const nextErrors: { factory_id?: string; horizon_hours?: string } = {};
    if (!forecastFactoryId) {
      nextErrors.factory_id = "Please select a factory.";
    }
    const rawHorizon = horizonHours.trim();
    const hNum = rawHorizon === "" ? Number.NaN : Number(rawHorizon);
    if (!Number.isFinite(hNum) || !Number.isInteger(hNum) || hNum < 1 || hNum > 168) {
      nextErrors.horizon_hours = "Horizon must be an integer between 1 and 168 hours.";
    }

    setForecastFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    await executeForecast({
      factory_id: forecastFactoryId,
      demand_id: forecastDemandId === ALL_DEMANDS_VALUE ? null : forecastDemandId,
      horizon_hours: Number(rawHorizon),
    });
  };

  if (loadingPark) return <LoadingState rows={4} />;
  if (parkError || !park) {
    return <ErrorState message={parkError ?? "Unable to load park metadata."} onRetry={refetchPark} />;
  }

  const summarySource = recommendations ?? [];
  const criticalWarningCount = summarySource.filter(
    (r) => r.severity === "critical" || r.severity === "warning",
  ).length;
  const estPotentialHeatKwh = summarySource.reduce(
    (sum, r) => sum + r.estimated_heat_recovery_kwh,
    0,
  );
  const estPotentialSavingsUsd = summarySource.reduce(
    (sum, r) => sum + r.estimated_cost_savings_usd,
    0,
  );

  return (
    <div className="space-y-8">
      <section className="border-b border-[#dcd6c8] pb-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <div className="flex items-center gap-2">
              {isMockMode && <Badge tone="amber">Simulated data · Not measured</Badge>}
              <span className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#0f766e]">
                AI Insights & Demand Forecasting
              </span>
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#1c1f24] sm:text-4xl">
              SEE WHAT&apos;S NEXT.
              <br />
              <span className="text-[#0f766e]">MAKE BETTER ENERGY DECISIONS.</span>
            </h1>
            <p className="text-sm text-slate-600">
              Advisory optimization recommendations and 1–168 hour thermal demand forecasts grounded in park data.
            </p>
          </div>
        </div>
      </section>

      {/* Recommendation Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Recommendations"
          value={String(summarySource.length)}
          subtitle={`Showing ${filteredRecs.length} matching filters`}
          icon={Sparkles}
          tone="teal"
        />
        <KpiCard
          label="Critical & Warning"
          value={String(criticalWarningCount)}
          subtitle="High-attention advisory items"
          icon={AlertTriangle}
          tone={criticalWarningCount > 0 ? "slate" : "green"}
        />
        <KpiCard
          label="Est. Potential Heat Recovery"
          value={fmtEnergy(estPotentialHeatKwh)}
          subtitle={`Estimated potential (${fmtNumber(estPotentialHeatKwh, 0)} kWh) · Not applied`}
          icon={Flame}
          tone="green"
        />
        <KpiCard
          label="Est. Potential Cost Savings"
          value={fmtUsd(estPotentialSavingsUsd)}
          subtitle="Estimated potential savings · Not guaranteed"
          icon={DollarSign}
          tone="teal"
        />
      </div>

      {/* Recommendations Explorer */}
      <Card>
        <CardHeader className="flex flex-wrap flex-row items-start justify-between gap-3 space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-teal-600" />
              Intelligent Recommendations Explorer
            </CardTitle>
            <CardDescription>
              Advisory insights grounded in park configuration and simulation outputs (recommendations are not automatically applied)
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={refetchRecs} disabled={loadingRecs}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label>Category</Label>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {humanize(c)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label>Severity</Label>
              <Select value={severityFilter} onValueChange={setSeverityFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Severities</SelectItem>
                  {SEVERITIES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {humanize(s)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label>Affected Factory</Label>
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

          <form onSubmit={handleApplySimFilter} className="flex flex-wrap items-end gap-2">
            <div className="min-w-[260px] flex-1 space-y-1">
              <Label htmlFor="rec-sim-id">Optional Simulation ID Filter (UUID)</Label>
              <Input
                id="rec-sim-id"
                value={simIdInput}
                onChange={(e) => setSimIdInput(e.target.value)}
                placeholder="e.g. 99999999-9999-4999-8999-999999999901"
                aria-invalid={Boolean(simIdFilterError)}
              />
            </div>
            <Button type="submit" variant="outline" size="sm" disabled={loadingRecs}>
              Apply Simulation ID
            </Button>
            {appliedSimId && (
              <Button type="button" variant="ghost" size="sm" onClick={handleClearSimFilter}>
                Clear
              </Button>
            )}
          </form>
          {simIdFilterError && <p className="text-xs text-rose-600">{simIdFilterError}</p>}

          {loadingRecs ? (
            <LoadingState rows={3} />
          ) : recsError ? (
            <ErrorState message={recsError} onRetry={refetchRecs} />
          ) : filteredRecs.length === 0 ? (
            <EmptyState
              title="No matching recommendations"
              description="Adjust your category, severity, or factory filters, or run a simulation to generate advisory insights."
            />
          ) : (
            <div className="space-y-3">
              {filteredRecs.map((rec) => {
                const navAction = getCategoryAction(rec);
                const actionEntries = Object.entries(rec.recommended_action ?? {});

                return (
                  <div key={rec.id} className="rounded-lg border bg-white p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={SEVERITY_TONES[rec.severity]}>
                            {humanize(rec.severity)}
                          </Badge>
                          <Badge tone="neutral">{humanize(rec.category)}</Badge>
                          <span className="text-xs text-muted-foreground tabular">
                            Confidence: {fmtPct(rec.confidence_score * 100, 0)}
                          </span>
                        </div>
                        <h4 className="text-sm font-semibold text-slate-900">{rec.title}</h4>
                      </div>
                      <span className="text-xs text-muted-foreground tabular">
                        {fmtDateTime(rec.created_at)}
                      </span>
                    </div>

                    <p className="text-sm text-slate-600">{rec.description}</p>

                    <div className="grid gap-2 sm:grid-cols-3 rounded-md border bg-slate-50/70 p-3 text-xs">
                      <div>
                        <span className="text-muted-foreground">Est. Potential Recovery: </span>
                        <strong className="text-emerald-700 tabular">
                          {fmtEnergy(rec.estimated_heat_recovery_kwh)} (
                          {fmtNumber(rec.estimated_heat_recovery_kwh, 0)} kWh)
                        </strong>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Est. Potential Savings: </span>
                        <strong className="text-teal-700 tabular">
                          {fmtUsd(rec.estimated_cost_savings_usd)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Est. CO₂ Reduction: </span>
                        <strong className="text-emerald-700 tabular">
                          {fmtCo2(rec.estimated_co2_reduction_kg)}
                        </strong>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-muted-foreground">Affected Factories:</span>
                        {rec.affected_factory_ids.length === 0 ? (
                          <span className="text-muted-foreground">Park-wide</span>
                        ) : (
                          rec.affected_factory_ids.map((fid) => (
                            <Link
                              key={fid}
                              to={`/factories/${fid}`}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-teal-700 hover:bg-teal-50"
                            >
                              <FactoryIcon className="h-3 w-3" />
                              {factoryMap.get(fid)?.name ?? fid}
                            </Link>
                          ))
                        )}
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(navAction.to)}
                      >
                        {navAction.label}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>

                    {actionEntries.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 border-t pt-2.5 text-xs text-muted-foreground">
                        <span className="font-medium text-slate-700">Action Metadata:</span>
                        {actionEntries.map(([k, v]) => (
                          <code
                            key={k}
                            className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700"
                          >
                            {k}: {formatActionValue(v)}
                          </code>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Heat Demand Forecasting */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-teal-600" />
            Heat Demand Forecasting
          </CardTitle>
          <CardDescription>
            Forecast factory or process-specific thermal demand power (kW) across a 1–168 hour horizon
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <form
            onSubmit={handleForecastSubmit}
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-start"
            noValidate
          >
            <div className="space-y-1.5">
              <Label>Factory *</Label>
              <Select
                value={forecastFactoryId}
                onValueChange={(nextId) => {
                  setForecastFactoryId(nextId);
                  setForecastDemandId(ALL_DEMANDS_VALUE);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select factory" />
                </SelectTrigger>
                <SelectContent>
                  {park.factories.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {forecastFieldErrors.factory_id && (
                <p className="text-xs text-rose-600">{forecastFieldErrors.factory_id}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Heat Demand (optional)</Label>
              <Select value={forecastDemandId} onValueChange={setForecastDemandId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_DEMANDS_VALUE}>All Factory Demands</SelectItem>
                  {factoryDemands.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fc-horizon">Horizon (1–168 hours) *</Label>
              <Input
                id="fc-horizon"
                type="number"
                min={1}
                max={168}
                step={1}
                value={horizonHours}
                onChange={(e) => setHorizonHours(e.target.value)}
                aria-invalid={Boolean(forecastFieldErrors.horizon_hours)}
              />
              {forecastFieldErrors.horizon_hours && (
                <p className="text-xs text-rose-600">{forecastFieldErrors.horizon_hours}</p>
              )}
            </div>

            <div className="pt-5">
              <Button type="submit" className="w-full" disabled={isForecasting}>
                <TrendingUp className="h-4 w-4" />
                {isForecasting ? "Forecasting..." : "Run Demand Forecast"}
              </Button>
            </div>
          </form>

          {forecastError && (
            <ErrorState
              message={forecastError}
              onRetry={lastForecastReq ? () => executeForecast(lastForecastReq) : undefined}
            />
          )}

          {!forecastResult && !forecastError && (
            <EmptyState
              title="No demand forecast generated yet"
              description="Select a factory and time horizon (1–168 hours) to forecast thermal demand power (kW)."
            />
          )}

          {forecastResult && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
                <div className="rounded-md border bg-slate-50/70 p-3">
                  <p className="text-xs text-muted-foreground">Total Predicted Energy</p>
                  <p className="font-semibold text-teal-700 tabular">
                    {fmtEnergy(forecastResult.total_predicted_energy_kwh)}
                  </p>
                  <p className="text-[11px] text-muted-foreground tabular">
                    {fmtNumber(forecastResult.total_predicted_energy_kwh, 1)} kWh over{" "}
                    {forecastResult.horizon_hours}h
                  </p>
                </div>

                <div className="rounded-md border bg-slate-50/70 p-3">
                  <p className="text-xs text-muted-foreground">Confidence Level</p>
                  <p className="font-semibold text-slate-900 tabular">
                    {fmtPct(forecastResult.confidence_level_pct, 1)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">Reported forecast band</p>
                </div>

                <div className="rounded-md border bg-slate-50/70 p-3">
                  <p className="text-xs text-muted-foreground">Model Name (Backend)</p>
                  <p className="break-words font-semibold text-slate-900">{forecastResult.model_name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    Generated {fmtDateTime(forecastResult.generated_at)}
                  </p>
                </div>

                <div className="rounded-md border bg-slate-50/70 p-3">
                  <p className="text-xs text-muted-foreground">Target Scope</p>
                  <p className="truncate font-semibold text-slate-900">
                    {factoryMap.get(forecastResult.factory_id)?.name ?? forecastResult.factory_id}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {forecastResult.demand_id
                      ? (demandMap.get(forecastResult.demand_id)?.name ?? forecastResult.demand_id)
                      : "All Factory Demands"}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span>Forecast ID: {forecastResult.forecast_id}</span>
                <span>Factory ID: {forecastResult.factory_id}</span>
                {forecastResult.demand_id && <span>Demand ID: {forecastResult.demand_id}</span>}
              </div>

              <ForecastChart points={forecastResult.points} isMock={isMockMode} />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
