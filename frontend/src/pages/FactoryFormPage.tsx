import { ArrowLeft } from "lucide-react";
import * as React from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ErrorState, LoadingState } from "@/components/common/StateViews";
import { FactoryForm } from "@/components/forms/FactoryForm";
import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/useApi";
import { api } from "@/services";
import type { FactoryCreate } from "@/types";

export function FactoryFormPage() {
  const { factoryId } = useParams<{ factoryId: string }>();
  const isEdit = Boolean(factoryId);
  const navigate = useNavigate();

  const { data: existing, isLoading, error, refetch } = useApi(
    () => (factoryId ? api.getFactory(factoryId) : Promise.resolve(null)),
    [factoryId],
  );

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const handleSubmit = async (payload: FactoryCreate) => {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      if (isEdit && factoryId) {
        const updated = await api.updateFactory(factoryId, payload);
        navigate(`/factories/${updated.id}`);
      } else {
        const created = await api.createFactory(payload);
        navigate(`/factories/${created.id}`);
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to save factory.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isEdit && isLoading) {
    return <LoadingState rows={4} />;
  }

  if (isEdit && error) {
    return <ErrorState message={error} onRetry={refetch} />;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" onClick={() => navigate("/factories")}>
          <ArrowLeft className="h-4 w-4" />
          Back to Factories
        </Button>
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            {isEdit ? `Edit ${existing?.name ?? "Factory"}` : "Add New Factory"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {isEdit ? "Update factory configuration" : "Register a new industrial park facility"}
          </p>
        </div>
      </div>

      <FactoryForm
        initialFactory={existing}
        isSubmitting={isSubmitting}
        submitError={submitError}
        onSubmit={handleSubmit}
        onCancel={() => navigate(isEdit && factoryId ? `/factories/${factoryId}` : "/factories")}
      />
    </div>
  );
}
