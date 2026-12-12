import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { IndustrialParkScene } from "../scenes/IndustrialParkScene";
import { SIMULATION_SCENARIOS } from "./simulationScenarios";

type ScenarioKey = "baseline" | "discharge" | "standby";

function DigitalTwinPreviewApp() {
  const [scenario, setScenario] = useState<ScenarioKey>("baseline");
  const [selectedFactoryId, setSelectedFactoryId] = useState<string | null>(null);
  const [showRejectedHeat, setShowRejectedHeat] = useState(true);

  const activeResult =
    scenario === "standby" ? null : SIMULATION_SCENARIOS[scenario];

  return (
    <div style={{ width: "100vw", height: "100vh", display: "flex", flexDirection: "column" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "10px 16px",
          background: "#0f172a",
          borderBottom: "1px solid #1e293b",
          color: "#f8fafc",
          fontFamily: "ui-sans-serif, system-ui, sans-serif",
          fontSize: "13px",
          gap: "12px",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <strong>3D Digital Twin Preview (Simulation-Engine Output)</strong>
          <button
            type="button"
            onClick={() => setScenario("baseline")}
            style={{
              padding: "5px 10px",
              borderRadius: "6px",
              border: "1px solid #334155",
              background: scenario === "baseline" ? "#0284c7" : "#1e293b",
              color: "#f8fafc",
              cursor: "pointer",
            }}
          >
            24h Baseline (Charging + ORC)
          </button>
          <button
            type="button"
            onClick={() => setScenario("discharge")}
            style={{
              padding: "5px 10px",
              borderRadius: "6px",
              border: "1px solid #334155",
              background: scenario === "discharge" ? "#0891b2" : "#1e293b",
              color: "#f8fafc",
              cursor: "pointer",
            }}
          >
            Night Discharge Only
          </button>
          <button
            type="button"
            onClick={() => setScenario("standby")}
            style={{
              padding: "5px 10px",
              borderRadius: "6px",
              border: "1px solid #334155",
              background: scenario === "standby" ? "#475569" : "#1e293b",
              color: "#f8fafc",
              cursor: "pointer",
            }}
          >
            Standby
          </button>
        </div>

        <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={showRejectedHeat}
            onChange={(e) => setShowRejectedHeat(e.target.checked)}
          />
          Show Rejected Heat Plumes
        </label>
      </div>

      <div style={{ flex: 1, minHeight: 0 }}>
        <IndustrialParkScene
          visualization={activeResult?.visualization ?? null}
          selectedFactoryId={selectedFactoryId}
          onSelectFactory={setSelectedFactoryId}
          showRejectedHeat={showRejectedHeat}
          isLoading={false}
        />
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <DigitalTwinPreviewApp />
  </StrictMode>,
);
