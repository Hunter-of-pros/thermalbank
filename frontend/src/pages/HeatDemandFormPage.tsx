import { ArrowLeft } from "lucide-react";
import * as React from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ErrorState, LoadingState } from "@/components/common/StateViews";
import { HeatDemandForm } from "@/components/forms/HeatDemandForm";
import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/useApi";
import { api } from "@/services";
import type { HeatDemandCreate } from "@/types";

export function HeatDemandFormPage() {
  const { demandId } = useParams<{ demandId: string }>();
  const isEdit = Boolean(demandId);
  const navigate = useNavigate();

  const { data, isLoading, error, refetch } = useApi(async () => {
    const factories = await api.listFactories();
    if (!demandId) return { factories, demand: null };
    const lists = await Promise.all(factories.map((f) => api.listHeatDemands(f.id)));
    const demand = lists.flat().find((d) => d.id === demandId) ?? null;
    if (!demand) throw new Error("Heat demand not found");
    return { factories, demand };
  }, [demandId]);

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const handleSubmit = async (factoryId: string, payload: HeatDemandCreate) => {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      if (isEdit && demandId) {
        const updated = await api.updateHeatDemand(demandId, payload);
        navigate(`/heat-demands/${updated.id}`);
      } else {
        const created = await api.createHeatDemand(factoryId, payload);
        navigate(`/heat-demands/${created.id}`);
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to save heat demand.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) return <LoadingState rows={4} />;
  if (error || !data) return <ErrorState message={error ?? "Unable to load form."} onRetry={refetch} />;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" onClick={() => navigate("/heat-demands")}>
          <ArrowLeft className="h-4 w-4" />
          Back to Heat Demands
        </Button>
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            {isEdit ? `Edit ${data.demand?.name ?? "Heat Demand"}` : "Add Heat Demand"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {isEdit ? "Update thermal process demand" : "Register a new thermal process demand"}
          </p>
        </div>
      </div>

      <HeatDemandForm
        factories={data.factories}
        initialDemand={data.demand}
        isSubmitting={isSubmitting}
        submitError={submitError}
        onSubmit={handleSubmit}
        onCancel={() => navigate(isEdit && demandId ? `/heat-demands/${demandId}` : "/heat-demands")}
      />
    </div>
  );
}
