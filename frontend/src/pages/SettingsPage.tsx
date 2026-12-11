import samplePark from "@shared/sample-data/industrial-park.json";
import {
  Activity,
  ArrowRight,
  BatteryCharging,
  Cpu,
  Database,
  Globe,
  Play,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sparkles,
  Zap,
} from "lucide-react";
import * as React from "react";
import { useNavigate } from "react-router-dom";
import { ErrorState, LoadingState } from "@/components/common/StateViews";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, Switch, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { useApi } from "@/hooks/useApi";
import { frontendConfig } from "@/lib/env";
import { fmtDateTime, fmtPct, fmtTemp } from "@/lib/format";
import {
  DEFAULT_UI_PREFERENCES,
  loadUiPreferences,
  resetUiPreferences,
  saveUiPreferences,
  subscribeUiPreferences,
  type UiPreferences,
} from "@/lib/preferences";
import { humanize } from "@/lib/utils";
import { api, isMockMode } from "@/services";
import type { SimulationSettings } from "@/types";

const RESOLVED_API_BASE_URL = frontendConfig.resolvedDisplayUrl;

const RAW_VITE_USE_MOCK = import.meta.env.VITE_USE_MOCK;

const REFERENCE_SIMULATION_SETTINGS =
  samplePark.default_simulation_request.settings as SimulationSettings;

export function SettingsPage() {
  const navigate = useNavigate();
  const {
    data: health,
    isLoading: loadingHealth,
    error: healthError,
    refetch: refetchHealth,
  } = useApi(() => api.getHealth(), []);

  const [prefs, setPrefs] = React.useState<UiPreferences>(() => loadUiPreferences());

  React.useEffect(() => {
    return subscribeUiPreferences((next) => setPrefs(next));
  }, []);

  const handleToggleSidebarPref = (checked: boolean) => {
    setPrefs(saveUiPreferences({ sidebarCollapsedByDefault: checked }));
  };

  const handleToggleRejectedHeatPref = (checked: boolean) => {
    setPrefs(saveUiPreferences({ showRejectedHeatByDefault: checked }));
  };

  const handleResetPreferences = () => {
    setPrefs(resetUiPreferences());
  };

  const isDefaultPrefs =
    prefs.sidebarCollapsedByDefault === DEFAULT_UI_PREFERENCES.sidebarCollapsedByDefault &&
    prefs.showRejectedHeatByDefault === DEFAULT_UI_PREFERENCES.showRejectedHeatByDefault;

  return (
    <div className="space-y-8">
      <section className="border-b border-[#dcd6c8] pb-6">
        <span className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#0f766e]">
          Platform Configuration
        </span>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#1c1f24] sm:text-4xl">
          SYSTEM DIAGNOSTICS.
          <br />
          <span className="text-[#0f766e]">WORKSPACE CONTROL.</span>
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Backend subsystem health diagnostics, environment configuration, and local workspace preferences.
        </p>
      </section>

      {/* Section 1 — System Health */}
      <Card>
        <CardHeader className="flex flex-wrap flex-row items-start justify-between gap-3 space-y-0">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-teal-600" />
                System Health & Subsystem Diagnostics
              </CardTitle>
              {isMockMode && <Badge tone="amber">Mock Health Probe</Badge>}
            </div>
            <CardDescription className="mt-1">
              Live status reported by GET /api/v1/health across API, database, simulation engine, and AI engine
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={refetchHealth} disabled={loadingHealth}>
            <RefreshCw className="h-3.5 w-3.5" />
            {loadingHealth ? "Checking..." : "Run Health Check"}
          </Button>
        </CardHeader>

        <CardContent>
          {loadingHealth ? (
            <LoadingState rows={2} />
          ) : healthError || !health ? (
            <ErrorState
              message={healthError ?? "Unable to reach health endpoint."}
              onRetry={refetchHealth}
            />
          ) : (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-md border bg-slate-50/70 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>API Service</span>
                    <Activity className="h-3.5 w-3.5 text-slate-500" />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900">v{health.version}</span>
                    <Badge tone={health.status === "healthy" ? "green" : "amber"}>
                      {humanize(health.status)}
                    </Badge>
                  </div>
                </div>

                <div className="rounded-md border bg-slate-50/70 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Database</span>
                    <Database className="h-3.5 w-3.5 text-slate-500" />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900">PostgreSQL</span>
                    <Badge tone={health.database === "connected" ? "green" : "red"}>
                      {humanize(health.database)}
                    </Badge>
                  </div>
                </div>

                <div className="rounded-md border bg-slate-50/70 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Simulation Engine</span>
                    <Cpu className="h-3.5 w-3.5 text-slate-500" />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900">Thermodynamics</span>
                    <Badge tone={health.simulation_engine === "ready" ? "green" : "red"}>
                      {humanize(health.simulation_engine)}
                    </Badge>
                  </div>
                </div>

                <div className="rounded-md border bg-slate-50/70 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>AI Engine</span>
                    <Sparkles className="h-3.5 w-3.5 text-slate-500" />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900">Optimization & ML</span>
                    <Badge tone={health.ai_engine === "ready" ? "green" : "red"}>
                      {humanize(health.ai_engine)}
                    </Badge>
                  </div>
                </div>
              </div>

              <p className="text-xs text-muted-foreground tabular">
                Last health timestamp: {fmtDateTime(health.timestamp)} ({health.timestamp})
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Section 2 — Environment and API Connection */}
      <Card>
        <CardHeader className="flex flex-wrap flex-row items-start justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-teal-600" />
              Environment & API Connection
            </CardTitle>
            <CardDescription>
              Read-only build and development environment configuration (configured in frontend environment files and not editable from this page)
            </CardDescription>
          </div>
          <Badge tone="neutral">Read-Only</Badge>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 text-sm">
          <div className="rounded-md border bg-slate-50/70 p-3.5 space-y-1">
            <p className="text-xs text-muted-foreground">Active Data Source Mode (VITE_USE_MOCK)</p>
            <div className="flex items-center gap-2 pt-0.5">
              <Badge tone={isMockMode ? "amber" : "green"}>
                {isMockMode ? "Mock Service" : "Live Backend API"}
              </Badge>
              <code className="text-xs text-slate-600">
                VITE_USE_MOCK={RAW_VITE_USE_MOCK ?? "(unset -> false)"}
              </code>
            </div>
          </div>

          <div className="rounded-md border bg-slate-50/70 p-3.5 space-y-1">
            <p className="text-xs text-muted-foreground">
              Resolved API Base URL (VITE_API_BASE_URL)
            </p>
            <code className="block truncate pt-0.5 text-xs font-medium text-slate-900">
              {RESOLVED_API_BASE_URL}
            </code>
            {frontendConfig.configError && (
              <p className="text-xs text-rose-600">{frontendConfig.configError}</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Section 3 — Local Workspace Preferences */}
      <Card>
        <CardHeader className="flex flex-wrap flex-row items-start justify-between gap-3 space-y-0">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-teal-600" />
                Local Workspace Preferences
              </CardTitle>
              <Badge tone="blue">Local Browser Only — Not Saved to Backend</Badge>
            </div>
            <CardDescription className="mt-1">
              Stored locally in this browser (thermalbank.ui_preferences.v1) and synchronized immediately across the workspace
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleResetPreferences}
            disabled={isDefaultPrefs}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset to Defaults
          </Button>
        </CardHeader>

        <CardContent className="space-y-3">
          <div className="flex items-center justify-between gap-4 rounded-md border bg-slate-50/70 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-slate-900">Collapse sidebar by default</p>
              <p className="text-xs text-muted-foreground">
                Starts desktop navigation in compact icon-rail mode and updates the active sidebar immediately
              </p>
            </div>
            <Switch
              checked={prefs.sidebarCollapsedByDefault}
              onCheckedChange={handleToggleSidebarPref}
              aria-label="Collapse sidebar by default"
            />
          </div>

          <div className="flex items-center justify-between gap-4 rounded-md border bg-slate-50/70 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-slate-900">
                Show rejected heat in the 3D Digital Twin by default
              </p>
              <p className="text-xs text-muted-foreground">
                Controls initial visibility of ambient heat-rejection streams in the Digital Twin panel
              </p>
            </div>
            <Switch
              checked={prefs.showRejectedHeatByDefault}
              onCheckedChange={handleToggleRejectedHeatPref}
              aria-label="Show rejected heat in the 3D Digital Twin by default"
            />
          </div>
        </CardContent>
      </Card>

      {/* Section 4 — Equipment Configuration Links */}
      <Card>
        <CardHeader>
          <CardTitle>Backend-Persisted Equipment Configurations</CardTitle>
          <CardDescription>
            Central thermal storage and ORC turbine parameters are managed via their dedicated API configuration modules
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-3 rounded-md border bg-white p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-teal-50 text-teal-600">
                <BatteryCharging className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">Thermal Storage Configuration</p>
                <p className="text-xs text-muted-foreground">PUT /api/v1/storage/config</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => navigate("/thermal-storage")}>
              Open
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-md border bg-white p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-emerald-50 text-emerald-600">
                <Zap className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">ORC Configuration</p>
                <p className="text-xs text-muted-foreground">PUT /api/v1/orc/config</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => navigate("/orc-energy")}>
              Open
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Section 5 — Reference Simulation Defaults */}
      <Card>
        <CardHeader className="flex flex-wrap flex-row items-start justify-between gap-3 space-y-0">
          <div>
            <CardTitle>Reference Simulation Defaults</CardTitle>
            <CardDescription>
              Baseline per-run parameters from shared/sample-data/industrial-park.json (passed per simulation run, not globally persisted settings)
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => navigate("/simulation")}>
            <Play className="h-3.5 w-3.5" />
            Open Simulation Runner
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <THead>
              <TR>
                <TH>Parameter</TH>
                <TH>Reference Default</TH>
                <TH>Parameter</TH>
                <TH>Reference Default</TH>
              </TR>
            </THead>
            <TBody>
              <TR>
                <TD className="text-xs text-muted-foreground">Duration (duration_hours)</TD>
                <TD className="font-medium">{REFERENCE_SIMULATION_SETTINGS.duration_hours} h</TD>
                <TD className="text-xs text-muted-foreground">Timestep (timestep_hours)</TD>
                <TD className="font-medium">{REFERENCE_SIMULATION_SETTINGS.timestep_hours} h</TD>
              </TR>
              <TR>
                <TD className="text-xs text-muted-foreground">Ambient Temp (ambient_temp_c)</TD>
                <TD className="font-medium">
                  {fmtTemp(REFERENCE_SIMULATION_SETTINGS.ambient_temp_c)}
                </TD>
                <TD className="text-xs text-muted-foreground">
                  Internal Reuse Priority (internal_reuse_priority_pct)
                </TD>
                <TD className="font-medium">
                  {fmtPct(REFERENCE_SIMULATION_SETTINGS.internal_reuse_priority_pct, 0)}
                </TD>
              </TR>
              <TR>
                <TD className="text-xs text-muted-foreground">
                  Pipe Loss / 100m (pipe_loss_per_100m_pct)
                </TD>
                <TD className="font-medium">
                  {fmtPct(REFERENCE_SIMULATION_SETTINGS.pipe_loss_per_100m_pct, 1)}
                </TD>
                <TD className="text-xs text-muted-foreground">
                  Min Temp Approach (min_temp_approach_c)
                </TD>
                <TD className="font-medium">
                  {fmtTemp(REFERENCE_SIMULATION_SETTINGS.min_temp_approach_c)}
                </TD>
              </TR>
              <TR>
                <TD className="text-xs text-muted-foreground">
                  Electricity Tariff (electricity_price_usd_per_kwh)
                </TD>
                <TD className="font-medium">
                  ${REFERENCE_SIMULATION_SETTINGS.electricity_price_usd_per_kwh.toFixed(2)} / kWh
                </TD>
                <TD className="text-xs text-muted-foreground">
                  Thermal Fuel Tariff (fuel_price_usd_per_kwh_thermal)
                </TD>
                <TD className="font-medium">
                  ${REFERENCE_SIMULATION_SETTINGS.fuel_price_usd_per_kwh_thermal.toFixed(2)} / kWh
                </TD>
              </TR>
              <TR>
                <TD className="text-xs text-muted-foreground">
                  CO₂ Factor Thermal (co2_emission_factor_kg_per_kwh_thermal)
                </TD>
                <TD className="font-medium">
                  {REFERENCE_SIMULATION_SETTINGS.co2_emission_factor_kg_per_kwh_thermal} kg/kWh
                </TD>
                <TD className="text-xs text-muted-foreground">
                  CO₂ Factor Electric (co2_emission_factor_kg_per_kwh_electric)
                </TD>
                <TD className="font-medium">
                  {REFERENCE_SIMULATION_SETTINGS.co2_emission_factor_kg_per_kwh_electric} kg/kWh
                </TD>
              </TR>
              <TR>
                <TD className="text-xs text-muted-foreground">
                  Optimization Mode (optimization_mode)
                </TD>
                <TD className="font-medium" colSpan={3}>
                  <Badge tone="teal">
                    {humanize(REFERENCE_SIMULATION_SETTINGS.optimization_mode)}
                  </Badge>
                </TD>
              </TR>
            </TBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
