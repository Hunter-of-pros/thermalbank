import { ArrowLeft, Flame, Pencil, Thermometer } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/StateViews";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { useApi } from "@/hooks/useApi";
import { fmtDateTime, fmtPct, fmtPower, fmtTemp } from "@/lib/format";
import { humanize } from "@/lib/utils";
import { api } from "@/services";

export function FactoryDetailPage() {
  const { factoryId } = useParams<{ factoryId: string }>();
  const navigate = useNavigate();

  const { data, isLoading, error, refetch } = useApi(async () => {
    if (!factoryId) throw new Error("Missing factory ID");
    const [factory, sources, demands] = await Promise.all([
      api.getFactory(factoryId),
      api.listHeatSources(factoryId),
      api.listHeatDemands(factoryId),
    ]);
    return { factory, sources, demands };
  }, [factoryId]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <LoadingState rows={3} />
        <LoadingState rows={3} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-4">
        <Button variant="outline" size="sm" onClick={() => navigate("/factories")}>
          <ArrowLeft className="h-4 w-4" />
          Back to Factories
        </Button>
        <ErrorState message={error ?? "Factory not found."} onRetry={refetch} />
      </div>
    );
  }

  const { factory, sources, demands } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => navigate("/factories")}>
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-slate-900">{factory.name}</h2>
              <Badge tone={factory.is_active ? "green" : "neutral"}>
                {factory.is_active ? "Active" : "Inactive"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {humanize(factory.factory_type)} · {humanize(factory.role)} · ID: {factory.id}
            </p>
          </div>
        </div>

        <Button size="sm" onClick={() => navigate(`/factories/${factory.id}/edit`)}>
          <Pencil className="h-3.5 w-3.5" />
          Edit Factory
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Factory Identification & Description</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="text-slate-700">
              {factory.description || "No description provided for this facility."}
            </p>
            <div className="grid gap-3 border-t pt-3 sm:grid-cols-2 text-xs text-muted-foreground">
              <div>Created: {fmtDateTime(factory.created_at)}</div>
              <div>Last Updated: {fmtDateTime(factory.updated_at)}</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Location & Schedule</CardTitle>
            <CardDescription>3D site coordinates and operating hours</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">3D Coordinates</span>
              <span className="font-medium tabular">
                ({factory.coordinates.x_m}, {factory.coordinates.y_m}, {factory.coordinates.z_m}) m
              </span>
            </div>
            {factory.coordinates.latitude != null && factory.coordinates.longitude != null && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">WGS84</span>
                <span className="font-medium tabular">
                  {factory.coordinates.latitude.toFixed(4)}, {factory.coordinates.longitude.toFixed(4)}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Operating Window</span>
              <span className="font-medium tabular">
                {factory.operating_schedule.start_hour}:00 – {factory.operating_schedule.end_hour}:00
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Days / Week</span>
              <span className="font-medium tabular">{factory.operating_schedule.days_per_week}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Capacity Factor</span>
              <span className="font-medium tabular">
                {fmtPct(factory.operating_schedule.capacity_factor * 100, 0)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-teal-600" />
            Associated Heat Sources ({sources.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {sources.length === 0 ? (
            <div className="p-5">
              <EmptyState
                title="No heat sources"
                description="This factory has no registered waste-heat sources."
              />
            </div>
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Source</TH>
                  <TH>Type</TH>
                  <TH>Thermal Power</TH>
                  <TH>Recoverable</TH>
                  <TH>Temperature</TH>
                  <TH>Status</TH>
                </TR>
              </THead>
              <TBody>
                {sources.map((s) => (
                  <TR key={s.id}>
                    <TD className="font-medium text-slate-900">{s.name}</TD>
                    <TD>{humanize(s.source_type)}</TD>
                    <TD>{fmtPower(s.thermal_power_kw)}</TD>
                    <TD className="text-emerald-700 font-medium">{fmtPower(s.recoverable_power_kw)}</TD>
                    <TD>{fmtTemp(s.temperature_c)}</TD>
                    <TD>
                      <Badge tone={s.is_active ? "green" : "neutral"}>
                        {s.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Thermometer className="h-4 w-4 text-teal-600" />
            Associated Heat Demands ({demands.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {demands.length === 0 ? (
            <div className="p-5">
              <EmptyState
                title="No heat demands"
                description="This factory has no registered thermal process demands."
              />
            </div>
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Demand</TH>
                  <TH>Process</TH>
                  <TH>Required Power</TH>
                  <TH>Required Temp</TH>
                  <TH>Priority</TH>
                  <TH>Status</TH>
                </TR>
              </THead>
              <TBody>
                {demands.map((d) => (
                  <TR key={d.id}>
                    <TD className="font-medium text-slate-900">{d.name}</TD>
                    <TD>{humanize(d.process_type)}</TD>
                    <TD>{fmtPower(d.required_power_kw)}</TD>
                    <TD>{fmtTemp(d.required_temperature_c)}</TD>
                    <TD>P{d.priority}</TD>
                    <TD>
                      <Badge tone={d.is_active ? "green" : "neutral"}>
                        {d.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
