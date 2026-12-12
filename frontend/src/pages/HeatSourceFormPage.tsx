import { ArrowLeft } from "lucide-react";
import * as React from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ErrorState, LoadingState } from "@/components/common/StateViews";
import { HeatSourceForm } from "@/components/forms/HeatSourceForm";
import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/useApi";
import { api } from "@/services";
import type { HeatSourceCreate } from "@/types";

export function HeatSourceFormPage() {
  const { sourceId } = useParams<{ sourceId: string }>();
  const isEdit = Boolean(sourceId);
  const navigate = useNavigate();

  const { data, isLoading, error, refetch } = useApi(async () => {
    const factories = await api.listFactories();
    if (!sourceId) return { factories, source: null };
    const lists = await Promise.all(factories.map((f) => api.listHeatSources(f.id)));
    const source = lists.flat().find((s) => s.id === sourceId) ?? null;
    if (!source) throw new Error("Heat source not found");
    return { factories, source };
  }, [sourceId]);

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const handleSubmit = async (factoryId: string, payload: HeatSourceCreate) => {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      if (isEdit && sourceId) {
        const updated = await api.updateHeatSource(sourceId, payload);
        navigate(`/heat-sources/${updated.id}`);
      } else {
        const created = await api.createHeatSource(factoryId, payload);
        navigate(`/heat-sources/${created.id}`);
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to save heat source.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) return <LoadingState rows={4} />;
  if (error || !data) return <ErrorState message={error ?? "Unable to load form."} onRetry={refetch} />;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" onClick={() => navigate("/heat-sources")}>
          <ArrowLeft className="h-4 w-4" />
          Back to Heat Sources
        </Button>
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            {isEdit ? `Edit ${data.source?.name ?? "Heat Source"}` : "Add Heat Source"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {isEdit ? "Update waste-heat stream parameters" : "Register a new waste-heat stream"}
          </p>
        </div>
      </div>

      <HeatSourceForm
        factories={data.factories}
        initialSource={data.source}
        isSubmitting={isSubmitting}
        submitError={submitError}
        onSubmit={handleSubmit}
        onCancel={() => navigate(isEdit && sourceId ? `/heat-sources/${sourceId}` : "/heat-sources")}
      />
    </div>
  );
}
