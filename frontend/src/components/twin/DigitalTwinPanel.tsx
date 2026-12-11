import { Box, Eye, EyeOff } from "lucide-react";
import * as React from "react";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { Badge } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { IndustrialParkScene } from "@/digital-twin/scenes/IndustrialParkScene";
import type { DigitalTwinCanvasProps } from "@/types";

const DigitalTwinScene = IndustrialParkScene as unknown as React.ComponentType<DigitalTwinCanvasProps>;

interface DigitalTwinPanelProps {
  visualization?: DigitalTwinCanvasProps["visualization"];
  selectedFactoryId?: string | null;
  onSelectFactory?: (factoryId: string) => void;
  isLoading?: boolean;
}

function TwinPlaceholder({ message }: { message: string }) {
  return (
    <div className="flex h-[320px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-teal-50 text-teal-600">
        <Box className="h-5 w-5" />
      </div>
      <p className="text-sm font-medium text-slate-900">3D Industrial Digital Twin</p>
      <p className="mt-1 max-w-md text-xs text-muted-foreground">{message}</p>
      <Badge tone="teal" className="mt-3">
        Integration Boundary · Member 4
      </Badge>
    </div>
  );
}

/**
 * Integration boundary for Member 4's 3D Digital Twin (`IndustrialParkScene`).
 * Passes `DigitalTwinCanvasProps` unchanged and isolates render errors until
 * the 3D scene module is implemented.
 */
export function DigitalTwinPanel({
  visualization = null,
  selectedFactoryId = null,
  onSelectFactory,
  isLoading = false,
}: DigitalTwinPanelProps) {
  const [showRejectedHeat, setShowRejectedHeat] = React.useState(true);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0">
        <div>
          <CardTitle>Industrial Park 3D Digital Twin</CardTitle>
          <CardDescription>
            Live spatial visualization driven by simulation output
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowRejectedHeat((prev) => !prev)}
        >
          {showRejectedHeat ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          {showRejectedHeat ? "Rejected Heat: On" : "Rejected Heat: Off"}
        </Button>
      </CardHeader>
      <CardContent>
        <ErrorBoundary
          fallback={
            <TwinPlaceholder message="3D Digital Twin module pending implementation in src/digital-twin/scenes/IndustrialParkScene.tsx. Data will stream here automatically via DigitalTwinCanvasProps." />
          }
        >
          <React.Suspense fallback={<TwinPlaceholder message="Loading 3D Digital Twin..." />}>
            <DigitalTwinScene
              visualization={visualization}
              selectedFactoryId={selectedFactoryId}
              onSelectFactory={onSelectFactory}
              showRejectedHeat={showRejectedHeat}
              isLoading={isLoading}
            />
          </React.Suspense>
        </ErrorBoundary>
      </CardContent>
    </Card>
  );
}
