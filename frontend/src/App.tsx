import { useState } from "react";
import { useThermalData } from "./hooks/useThermalData";
import { DashboardLayout, type NavPage } from "./layouts/DashboardLayout";
import { EnvironmentalImpactPage } from "./pages/EnvironmentalImpactPage";
import { FacilitiesPage } from "./pages/FacilitiesPage";
import { HeatMatchingPage } from "./pages/HeatMatchingPage";
import { OverviewPage } from "./pages/OverviewPage";
import { RecoveryTechPage } from "./pages/RecoveryTechPage";
import { RegisterHeatDemandPage } from "./pages/RegisterHeatDemandPage";
import { RegisterHeatSourcePage } from "./pages/RegisterHeatSourcePage";

export default function App() {
  const [activePage, setActivePage] = useState<NavPage>("overview");
  const { data, isLoading, error, refresh } = useThermalData();

  return (
    <DashboardLayout
      activePage={activePage}
      onNavigate={setActivePage}
      health={data.health}
      onRefresh={() => void refresh()}
      isLoading={isLoading}
    >
      {activePage === "overview" && (
        <OverviewPage data={data} isLoading={isLoading} error={error} onNavigate={setActivePage} />
      )}
      {activePage === "facilities" && <FacilitiesPage data={data} onRefresh={refresh} />}
      {activePage === "register-source" && (
        <RegisterHeatSourcePage factories={data.factories} onSuccess={refresh} />
      )}
      {activePage === "register-demand" && (
        <RegisterHeatDemandPage factories={data.factories} onSuccess={refresh} />
      )}
      {activePage === "matching" && <HeatMatchingPage />}
      {activePage === "recovery" && <RecoveryTechPage storage={data.storage} orc={data.orc} />}
      {activePage === "impact" && <EnvironmentalImpactPage data={data} />}
    </DashboardLayout>
  );
}
