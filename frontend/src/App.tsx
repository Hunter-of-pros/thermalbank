import * as React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { WorkspaceRouteLoader } from "@/components/common/StateViews";
import { EclipseOpeningHero } from "@/components/hero/EclipseOpeningHero";
import { AppLayout } from "@/layouts/AppLayout";

const OverviewPage = React.lazy(() =>
  import("@/pages/OverviewPage").then((m) => ({ default: m.OverviewPage })),
);
const FactoriesPage = React.lazy(() =>
  import("@/pages/FactoriesPage").then((m) => ({ default: m.FactoriesPage })),
);
const FactoryDetailPage = React.lazy(() =>
  import("@/pages/FactoryDetailPage").then((m) => ({ default: m.FactoryDetailPage })),
);
const FactoryFormPage = React.lazy(() =>
  import("@/pages/FactoryFormPage").then((m) => ({ default: m.FactoryFormPage })),
);
const HeatSourcesPage = React.lazy(() =>
  import("@/pages/HeatSourcesPage").then((m) => ({ default: m.HeatSourcesPage })),
);
const HeatSourceDetailPage = React.lazy(() =>
  import("@/pages/HeatSourceDetailPage").then((m) => ({ default: m.HeatSourceDetailPage })),
);
const HeatSourceFormPage = React.lazy(() =>
  import("@/pages/HeatSourceFormPage").then((m) => ({ default: m.HeatSourceFormPage })),
);
const HeatDemandsPage = React.lazy(() =>
  import("@/pages/HeatDemandsPage").then((m) => ({ default: m.HeatDemandsPage })),
);
const HeatDemandDetailPage = React.lazy(() =>
  import("@/pages/HeatDemandDetailPage").then((m) => ({ default: m.HeatDemandDetailPage })),
);
const HeatDemandFormPage = React.lazy(() =>
  import("@/pages/HeatDemandFormPage").then((m) => ({ default: m.HeatDemandFormPage })),
);
const HeatAllocationPage = React.lazy(() =>
  import("@/pages/HeatAllocationPage").then((m) => ({ default: m.HeatAllocationPage })),
);
const SimulationPage = React.lazy(() =>
  import("@/pages/SimulationPage").then((m) => ({ default: m.SimulationPage })),
);
const ThermalStoragePage = React.lazy(() =>
  import("@/pages/ThermalStoragePage").then((m) => ({ default: m.ThermalStoragePage })),
);
const ORCEnergyPage = React.lazy(() =>
  import("@/pages/ORCEnergyPage").then((m) => ({ default: m.ORCEnergyPage })),
);
const AIInsightsPage = React.lazy(() =>
  import("@/pages/AIInsightsPage").then((m) => ({ default: m.AIInsightsPage })),
);
const AnalyticsPage = React.lazy(() =>
  import("@/pages/AnalyticsPage").then((m) => ({ default: m.AnalyticsPage })),
);
const SettingsPage = React.lazy(() =>
  import("@/pages/SettingsPage").then((m) => ({ default: m.SettingsPage })),
);

function LazyRoute({ children }: { children: React.ReactNode }) {
  return <React.Suspense fallback={<WorkspaceRouteLoader />}>{children}</React.Suspense>;
}

const INTRO_SEEN_KEY = "thermalbank.intro_seen.v1";

export function App() {
  const [showIntro, setShowIntro] = React.useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(INTRO_SEEN_KEY) !== "true";
    } catch {
      return true;
    }
  });

  const handleCompleteIntro = React.useCallback(() => {
    try {
      window.sessionStorage.setItem(INTRO_SEEN_KEY, "true");
    } catch {
      // Ignore storage errors
    }
    setShowIntro(false);
  }, []);

  React.useEffect(() => {
    const onReplay = () => setShowIntro(true);
    window.addEventListener("thermalbank:replay-intro", onReplay);
    return () => window.removeEventListener("thermalbank:replay-intro", onReplay);
  }, []);

  return (
    <BrowserRouter>
      {showIntro && <EclipseOpeningHero onComplete={handleCompleteIntro} />}
      <Routes>
        <Route element={<AppLayout />}>
          <Route
            index
            element={
              <LazyRoute>
                <OverviewPage />
              </LazyRoute>
            }
          />
          <Route
            path="factories"
            element={
              <LazyRoute>
                <FactoriesPage />
              </LazyRoute>
            }
          />
          <Route
            path="factories/new"
            element={
              <LazyRoute>
                <FactoryFormPage />
              </LazyRoute>
            }
          />
          <Route
            path="factories/:factoryId"
            element={
              <LazyRoute>
                <FactoryDetailPage />
              </LazyRoute>
            }
          />
          <Route
            path="factories/:factoryId/edit"
            element={
              <LazyRoute>
                <FactoryFormPage />
              </LazyRoute>
            }
          />
          <Route
            path="heat-sources"
            element={
              <LazyRoute>
                <HeatSourcesPage />
              </LazyRoute>
            }
          />
          <Route
            path="heat-sources/new"
            element={
              <LazyRoute>
                <HeatSourceFormPage />
              </LazyRoute>
            }
          />
          <Route
            path="heat-sources/:sourceId"
            element={
              <LazyRoute>
                <HeatSourceDetailPage />
              </LazyRoute>
            }
          />
          <Route
            path="heat-sources/:sourceId/edit"
            element={
              <LazyRoute>
                <HeatSourceFormPage />
              </LazyRoute>
            }
          />
          <Route
            path="heat-demands"
            element={
              <LazyRoute>
                <HeatDemandsPage />
              </LazyRoute>
            }
          />
          <Route
            path="heat-demands/new"
            element={
              <LazyRoute>
                <HeatDemandFormPage />
              </LazyRoute>
            }
          />
          <Route
            path="heat-demands/:demandId"
            element={
              <LazyRoute>
                <HeatDemandDetailPage />
              </LazyRoute>
            }
          />
          <Route
            path="heat-demands/:demandId/edit"
            element={
              <LazyRoute>
                <HeatDemandFormPage />
              </LazyRoute>
            }
          />
          <Route
            path="heat-allocation"
            element={
              <LazyRoute>
                <HeatAllocationPage />
              </LazyRoute>
            }
          />
          <Route
            path="simulation"
            element={
              <LazyRoute>
                <SimulationPage />
              </LazyRoute>
            }
          />
          <Route
            path="thermal-storage"
            element={
              <LazyRoute>
                <ThermalStoragePage />
              </LazyRoute>
            }
          />
          <Route
            path="orc-energy"
            element={
              <LazyRoute>
                <ORCEnergyPage />
              </LazyRoute>
            }
          />
          <Route
            path="ai-insights"
            element={
              <LazyRoute>
                <AIInsightsPage />
              </LazyRoute>
            }
          />
          <Route
            path="analytics"
            element={
              <LazyRoute>
                <AnalyticsPage />
              </LazyRoute>
            }
          />
          <Route
            path="settings"
            element={
              <LazyRoute>
                <SettingsPage />
              </LazyRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
