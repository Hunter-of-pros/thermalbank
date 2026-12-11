import { ArrowLeft, Factory as FactoryIcon, Pencil, Trash2 } from "lucide-react";
import * as React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { ErrorState, LoadingState } from "@/components/common/StateViews";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/primitives";
import { useApi } from "@/hooks/useApi";
import { fmtDateTime, fmtPct, fmtPower, fmtTemp } from "@/lib/format";
import { humanize } from "@/lib/utils";
import { api } from "@/services";

export function HeatSourceDetailPage() {
  const { sourceId } = useParams<{ sourceId: string }>();
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  const { data, isLoading, error, refetch } = useApi(async () => {
    if (!sourceId) throw new Error("Missing heat source ID");
    const factories = await api.listFactories();
    const lists = await Promise.all(factories.map((f) => api.listHeatSources(f.id)));
    const source = lists.flat().find((s) => s.id === sourceId);
    if (!source) throw new Error("Heat source not found");
    const factory = factories.find((f) => f.id === source.factory_id) ?? null;
    return { source, factory };
  }, [sourceId]);

  const handleDelete = async () => {
    if (!data || isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteHeatSource(data.source.id);
      navigate("/heat-sources");
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Failed to delete heat source.");
      setConfirmOpen(false);
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) return <LoadingState rows={4} />;

  if (error || !data) {
    return (
      <div className="space-y-4">
        <Button variant="outline" size="sm" onClick={() => navigate("/heat-sources")}>
          <ArrowLeft className="h-4 w-4" />
          Back to Heat Sources
        </Button>
        <ErrorState message={error ?? "Heat source not found."} onRetry={refetch} />
      </div>
    );
  }

  const { source, factory } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => navigate("/heat-sources")}>
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-slate-900">{source.name}</h2>
              <Badge tone={source.is_active ? "green" : "neutral"}>
                {source.is_active ? "Active" : "Inactive"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {humanize(source.source_type)} · ID: {source.id}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/heat-sources/${source.id}/edit`)}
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
            <CardTitle>Thermal Characteristics</CardTitle>
            <CardDescription>Power capacity and temperature operating limits</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Thermal Power</span>
              <span className="font-medium tabular">{fmtPower(source.thermal_power_kw)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Recoverable Power</span>
              <span className="font-medium text-emerald-700 tabular">
                {fmtPower(source.recoverable_power_kw)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Source Temperature</span>
              <span className="font-medium tabular">{fmtTemp(source.temperature_c)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Min Recoverable Temp</span>
              <span className="font-medium tabular">{fmtTemp(source.min_recoverable_temp_c)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Availability Factor</span>
              <span className="font-medium tabular">
                {fmtPct(source.availability_factor * 100, 0)}
              </span>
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
                <span className="text-muted-foreground">{source.factory_id}</span>
              )}
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Source Type</span>
              <span className="font-medium">{humanize(source.source_type)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Created</span>
              <span className="tabular text-muted-foreground">{fmtDateTime(source.created_at)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Last Updated</span>
              <span className="tabular text-muted-foreground">{fmtDateTime(source.updated_at)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete Heat Source"
        description={`Are you sure you want to delete "${source.name}"? This action permanently removes the heat source.`}
        isConfirming={isDeleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
