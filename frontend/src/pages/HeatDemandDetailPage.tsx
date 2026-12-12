import { ArrowLeft, Factory as FactoryIcon, Pencil, Trash2 } from "lucide-react";
import * as React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { ErrorState, LoadingState } from "@/components/common/StateViews";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/primitives";
import { useApi } from "@/hooks/useApi";
import { fmtDateTime, fmtPower, fmtTemp } from "@/lib/format";
import { humanize } from "@/lib/utils";
import { api } from "@/services";

export function HeatDemandDetailPage() {
  const { demandId } = useParams<{ demandId: string }>();
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  const { data, isLoading, error, refetch } = useApi(async () => {
    if (!demandId) throw new Error("Missing heat demand ID");
    const factories = await api.listFactories();
    const lists = await Promise.all(factories.map((f) => api.listHeatDemands(f.id)));
    const demand = lists.flat().find((d) => d.id === demandId);
    if (!demand) throw new Error("Heat demand not found");
    const factory = factories.find((f) => f.id === demand.factory_id) ?? null;
    return { demand, factory };
  }, [demandId]);

  const handleDelete = async () => {
    if (!data || isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteHeatDemand(data.demand.id);
      navigate("/heat-demands");
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Failed to delete heat demand.");
      setConfirmOpen(false);
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) return <LoadingState rows={4} />;

  if (error || !data) {
    return (
      <div className="space-y-4">
        <Button variant="outline" size="sm" onClick={() => navigate("/heat-demands")}>
          <ArrowLeft className="h-4 w-4" />
          Back to Heat Demands
        </Button>
        <ErrorState message={error ?? "Heat demand not found."} onRetry={refetch} />
      </div>
    );
  }

  const { demand, factory } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => navigate("/heat-demands")}>
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-slate-900">{demand.name}</h2>
              <Badge tone={demand.is_active ? "green" : "neutral"}>
                {demand.is_active ? "Active" : "Inactive"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {humanize(demand.process_type)} · ID: {demand.id}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/heat-demands/${demand.id}/edit`)}
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </Button>
          <Button variant="destructive" size="sm" onClick={() => setConfirmOpen(true)}>
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </Button>
        </div>
      </div>

      {deleteError && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {deleteError}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Thermal Requirements</CardTitle>
            <CardDescription>Power, temperature range, and dispatch priority</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Required Power</span>
              <span className="font-medium text-teal-700 tabular">
                {fmtPower(demand.required_power_kw)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Required Temperature</span>
              <span className="font-medium tabular">{fmtTemp(demand.required_temperature_c)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Maximum Temperature</span>
              <span className="font-medium tabular">
                {demand.max_temperature_c != null ? fmtTemp(demand.max_temperature_c) : "—"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Priority</span>
              <span className="font-medium tabular">P{demand.priority}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Flexible Load</span>
              <Badge tone={demand.flexible ? "teal" : "neutral"}>
                {demand.flexible ? "Yes" : "Fixed"}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Factory & Record Metadata</CardTitle>
            <CardDescription>Parent facility relationship and timestamps</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Associated Factory</span>
              {factory ? (
                <Link
                  to={`/factories/${factory.id}`}
                  className="inline-flex items-center gap-1.5 font-medium text-teal-700 hover:underline"
                >
                  <FactoryIcon className="h-3.5 w-3.5" />
                  {factory.name}
                </Link>
              ) : (
                <span className="text-muted-foreground">{demand.factory_id}</span>
              )}
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Process Type</span>
              <span className="font-medium">{humanize(demand.process_type)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Created</span>
              <span className="tabular text-muted-foreground">{fmtDateTime(demand.created_at)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Last Updated</span>
              <span className="tabular text-muted-foreground">{fmtDateTime(demand.updated_at)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete Heat Demand"
        description={`Are you sure you want to delete "${demand.name}"? This action permanently removes the heat demand.`}
        isConfirming={isDeleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
