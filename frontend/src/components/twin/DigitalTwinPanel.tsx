import { Box, Eye, EyeOff } from "lucide-react";
import * as React from "react";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/primitives";
import { IndustrialParkScene } from "@/digital-twin/scenes/IndustrialParkScene";
import { loadUiPreferences, subscribeUiPreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import type { DigitalTwinCanvasProps } from "@/types";

const DigitalTwinScene =
  IndustrialParkScene as unknown as React.ComponentType<DigitalTwinCanvasProps>;

const LazyCommandParkViewport = React.lazy(
  () => import("@/components/twin/CommandParkViewport"),
);

interface DigitalTwinPanelProps {
  visualization?: DigitalTwinCanvasProps["visualization"];
  selectedFactoryId?: string | null;
  onSelectFactory?: (factoryId: string) => void;
  isLoading?: boolean;
  dark?: boolean;
}

function ViewportLoadingPlaceholder({ dark }: { dark: boolean }) {
  return (
    <div
      className={cn(
        "flex h-[480px] flex-col items-center justify-center rounded-lg border p-6 text-center sm:h-[540px]",
        dark
          ? "border-slate-800 bg-[#070c14] text-slate-300"
          : "border-dashed border-slate-300 bg-slate-50/70 text-slate-700",
      )}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-teal-500/15 text-teal-400">
        <Box className="h-5 w-5" />
      </div>
      <p className="font-display text-sm font-semibold">
        Loading 3D Industrial Park Command Viewport...
      </p>
      <p className="mt-1 max-w-md text-xs text-slate-400">
        Streaming spatial park geometry and thermal pipeline conduits
      </p>
    </div>
  );
}

/**
 * Integration boundary for Member 4's 3D Digital Twin (`IndustrialParkScene`).
 * Passes `DigitalTwinCanvasProps` unchanged. While Member 4's `IndustrialParkScene`
 * throws its scaffold stub error, `ErrorBoundary` renders the lazy-loaded Member 1
 * `CommandParkViewport` driven strictly by the same `DigitalTwinCanvasProps` contract.
 */
export function DigitalTwinPanel({
  visualization = null,
  selectedFactoryId = null,
  onSelectFactory,
  isLoading = false,
  dark = false,
}: DigitalTwinPanelProps) {
  const [showRejectedHeat, setShowRejectedHeat] = React.useState(
    () => loadUiPreferences().showRejectedHeatByDefault,
  );

  React.useEffect(() => {
    return subscribeUiPreferences((prefs) => {
      setShowRejectedHeat(prefs.showRejectedHeatByDefault);
    });
  }, []);

  const normalizedSelectedId = selectedFactoryId || null;
  const handleSelect = React.useCallback(
    (factoryId: string) => {
      if (!onSelectFactory) return;
      onSelectFactory(factoryId);
    },
    [onSelectFactory],
  );

  return (
    <Card
      className={cn(
        dark &&
          "border-slate-800/90 bg-slate-950/75 text-slate-100 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.75)]",
      )}
    >
      <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-4 space-y-0 pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className={cn(dark && "text-white")}>
              Industrial Park 3D Digital Twin
            </CardTitle>
            <Badge tone={dark ? "dark" : "teal"} className="font-mono-tech">
              DigitalTwinCanvasProps · Boundary Active
            </Badge>
          </div>
          <CardDescription className={cn("mt-0.5", dark && "text-slate-400")}>
            Spatial waste-heat recovery, storage SoC, and ORC generation driven by SimulationResult.visualization
          </CardDescription>
        </div>

        <Button
          variant="outline"
          size="sm"
          className={cn(
            dark &&
              "border-slate-700 bg-slate-900/90 text-slate-200 hover:border-teal-400/50 hover:bg-slate-800 hover:text-white",
          )}
          onClick={() => setShowRejectedHeat((prev) => !prev)}
        >
          {showRejectedHeat ? (
            <Eye className="h-3.5 w-3.5 text-teal-400" />
          ) : (
            <EyeOff className="h-3.5 w-3.5 text-slate-400" />
          )}
          {showRejectedHeat ? "Rejected Heat: On" : "Rejected Heat: Off"}
        </Button>
      </CardHeader>

      <CardContent>
        <ErrorBoundary
          fallback={
            <React.Suspense fallback={<ViewportLoadingPlaceholder dark={dark} />}>
              <LazyCommandParkViewport
                visualization={visualization}
                selectedFactoryId={normalizedSelectedId}
                onSelectFactory={handleSelect}
                showRejectedHeat={showRejectedHeat}
                isLoading={isLoading}
              />
            </React.Suspense>
          }
        >
          <React.Suspense fallback={<ViewportLoadingPlaceholder dark={dark} />}>
            <DigitalTwinScene
              visualization={visualization}
              selectedFactoryId={normalizedSelectedId}
              onSelectFactory={handleSelect}
              showRejectedHeat={showRejectedHeat}
              isLoading={isLoading}
            />
          </React.Suspense>
        </ErrorBoundary>
      </CardContent>
    </Card>
  );
}
