import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "@/layouts/AppLayout";
import { FactoriesPage } from "@/pages/FactoriesPage";
import { FactoryDetailPage } from "@/pages/FactoryDetailPage";
import { FactoryFormPage } from "@/pages/FactoryFormPage";
import { HeatSourceDetailPage } from "@/pages/HeatSourceDetailPage";
import { HeatSourceFormPage } from "@/pages/HeatSourceFormPage";
import { HeatSourcesPage } from "@/pages/HeatSourcesPage";
import { OverviewPage } from "@/pages/OverviewPage";
import { SectionPlaceholderPage } from "@/pages/SectionPlaceholderPage";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<OverviewPage />} />
          <Route path="factories" element={<FactoriesPage />} />
          <Route path="factories/new" element={<FactoryFormPage />} />
          <Route path="factories/:factoryId" element={<FactoryDetailPage />} />
          <Route path="factories/:factoryId/edit" element={<FactoryFormPage />} />
          <Route path="heat-sources" element={<HeatSourcesPage />} />
          <Route path="heat-sources/new" element={<HeatSourceFormPage />} />
          <Route path="heat-sources/:sourceId" element={<HeatSourceDetailPage />} />
          <Route path="heat-sources/:sourceId/edit" element={<HeatSourceFormPage />} />
          <Route
            path="heat-demands"
            element={
              <SectionPlaceholderPage
                title="Heat Demands"
                description="Manage thermal process requirements, temperature limits, and priorities."
                endpointHint="/api/v1/factories/{id}/heat-demands"
              />
            }
          />
          <Route
            path="heat-allocation"
            element={
              <SectionPlaceholderPage
                title="Heat Allocation"
                description="Inspect AI-matched source-to-demand pairings and inter-factory transfers."
                endpointHint="/api/v1/ai/optimize-allocation"
              />
            }
          />
          <Route
            path="simulation"
            element={
              <SectionPlaceholderPage
                title="Simulation"
                description="Configure thermodynamic scenarios, run 24h–8760h simulations, and compare results."
                endpointHint="/api/v1/simulation/run"
              />
            }
          />
          <Route
            path="thermal-storage"
            element={
              <SectionPlaceholderPage
                title="Thermal Storage"
                description="Configure the central thermal bank medium, capacity, and charge/discharge limits."
                endpointHint="/api/v1/storage"
              />
            }
          />
          <Route
            path="orc-energy"
            element={
              <SectionPlaceholderPage
                title="ORC Energy"
                description="Manage Organic Rankine Cycle turbine parameters and electricity generation."
                endpointHint="/api/v1/orc/config"
              />
            }
          />
          <Route
            path="ai-insights"
            element={
              <SectionPlaceholderPage
                title="AI Insights"
                description="Review AI-generated optimization recommendations and 1–168h demand forecasts."
                endpointHint="/api/v1/recommendations"
              />
            }
          />
          <Route
            path="analytics"
            element={
              <SectionPlaceholderPage
                title="Analytics"
                description="Explore timestep energy balances, recovered heat trends, and CO₂ reductions."
                endpointHint="/api/v1/simulation/{id}"
              />
            }
          />
          <Route
            path="settings"
            element={
              <SectionPlaceholderPage
                title="Settings"
                description="Application preferences and environment configuration."
                endpointHint="/api/v1/health"
              />
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
