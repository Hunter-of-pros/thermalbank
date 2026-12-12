import type { InspectedEntity, VisualizationData } from "../types";

interface EquipmentInspectorOverlayProps {
  visualization: VisualizationData | null;
  inspected: InspectedEntity;
  isLoading: boolean;
  onClose: () => void;
}

/**
 * HUD overlay displaying inspected factory, HX, pipe, storage, or ORC metrics
 * directly from VisualizationData (never invented locally).
 */
export function EquipmentInspectorOverlay({
  visualization,
  inspected,
  isLoading,
  onClose,
}: EquipmentInspectorOverlayProps) {
  const selectedFactory =
    (inspected?.kind === "factory" || inspected?.kind === "heat_exchanger") && visualization
      ? visualization.factories.find((f) => f.factory_id === inspected.factoryId) ?? null
      : null;

  const selectedFlow =
    inspected?.kind === "pipe" && visualization
      ? visualization.flows.find((fl) => fl.flow_id === inspected.flowId) ?? null
      : null;

  const relatedFlows =
    selectedFactory && visualization
      ? visualization.flows.filter(
          (fl) =>
            fl.source_factory_id === selectedFactory.factory_id ||
            fl.destination_factory_id === selectedFactory.factory_id,
        )
      : [];

  const hasValidInspection =
    visualization !== null &&
    inspected !== null &&
    (inspected.kind === "storage" ||
      inspected.kind === "orc" ||
      (inspected.kind === "pipe" && selectedFlow !== null) ||
      ((inspected.kind === "factory" || inspected.kind === "heat_exchanger") &&
        selectedFactory !== null));

  const isFullscreenActive =
    typeof document !== "undefined" &&
    Boolean(
      document.fullscreenElement ??
        (document as Document & { webkitFullscreenElement?: Element | null })
          .webkitFullscreenElement,
    );

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "14px",
        fontFamily: "ui-sans-serif, system-ui, sans-serif",
      }}
    >
      {/* Top Status Bar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px" }}>
        <div
          style={{
            background: "rgba(15, 23, 42, 0.86)",
            border: "1px solid rgba(148, 163, 184, 0.28)",
            borderRadius: "10px",
            padding: "8px 12px",
            color: "#e2e8f0",
            fontSize: "12px",
            pointerEvents: "auto",
          }}
        >
          <div style={{ fontWeight: 700, color: "#f8fafc" }}>ThermalBank 3D Digital Twin</div>
          {isLoading ? (
            <div style={{ color: "#38bdf8", marginTop: "2px" }}>Running thermal simulation...</div>
          ) : visualization ? (
            <div style={{ color: "#94a3b8", marginTop: "2px" }}>
              Storage: {visualization.storage_fill_pct.toFixed(1)}% | ORC:{" "}
              {visualization.orc_operating_status} ({visualization.orc_electrical_output_kw.toFixed(1)} kW)
            </div>
          ) : (
            <div style={{ color: "#94a3b8", marginTop: "2px" }}>
              Standby — run a simulation to animate live heat flows
            </div>
          )}
        </div>

        {/* Selected Factory / Equipment Inspector Card */}
        {hasValidInspection && visualization && inspected && (
          <div
            style={{
              width: "300px",
              marginTop: isFullscreenActive ? "48px" : "0px",
              background: "rgba(15, 23, 42, 0.92)",
              border: "1px solid rgba(56, 189, 248, 0.45)",
              borderRadius: "10px",
              padding: "12px",
              color: "#f8fafc",
              fontSize: "12px",
              pointerEvents: "auto",
              boxShadow: "0 10px 25px rgba(0,0,0,0.45)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong>
                {inspected.kind === "factory" && selectedFactory
                  ? selectedFactory.name
                  : inspected.kind === "heat_exchanger"
                    ? `${inspected.label} — Heat Exchanger`
                    : inspected.kind === "pipe"
                      ? "Insulated Heat Pipe"
                      : inspected.kind === "storage"
                        ? "Thermal Storage Bank"
                        : "ORC Power Unit"}
              </strong>
              <button
                type="button"
                onClick={onClose}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#94a3b8",
                  cursor: "pointer",
                  fontSize: "14px",
                }}
                aria-label="Close inspector"
              >
                ✕
              </button>
            </div>

            {(inspected.kind === "factory" || inspected.kind === "heat_exchanger") && selectedFactory && (
              <div style={{ marginTop: "8px", lineHeight: 1.55, color: "#cbd5e1" }}>
                <div>Type: {selectedFactory.factory_type}</div>
                <div>Status: {selectedFactory.status}</div>
                <div>Waste Heat: {selectedFactory.waste_heat_kw.toFixed(1)} kW</div>
                <div>Heat Demand: {selectedFactory.demand_kw.toFixed(1)} kW</div>
                <div>
                  Coords: ({selectedFactory.coordinates.x_m}m, {selectedFactory.coordinates.z_m}m)
                </div>
                {relatedFlows.length > 0 && (
                  <div style={{ marginTop: "6px", borderTop: "1px solid #334155", paddingTop: "6px" }}>
                    <div style={{ fontWeight: 600, color: "#f8fafc" }}>Connected Flows:</div>
                    {relatedFlows.slice(0, 5).map((fl) => (
                      <div key={fl.flow_id} style={{ fontSize: "11px" }}>
                        • {fl.flow_type} [{fl.flow_status}]: {fl.heat_flow_power_kw.toFixed(1)} kW ({fl.temperature_c.toFixed(0)}°C)
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {inspected.kind === "pipe" && selectedFlow && (
              <div style={{ marginTop: "8px", lineHeight: 1.55, color: "#cbd5e1" }}>
                <div>Flow Type: {selectedFlow.flow_type}</div>
                <div>Status: {selectedFlow.flow_status}</div>
                <div>Thermal Power: {selectedFlow.heat_flow_power_kw.toFixed(1)} kW</div>
                <div>Temperature: {selectedFlow.temperature_c.toFixed(1)} °C</div>
              </div>
            )}

            {inspected.kind === "storage" && (
              <div style={{ marginTop: "8px", lineHeight: 1.55, color: "#cbd5e1" }}>
                <div>State of Charge: {visualization.storage_fill_pct.toFixed(1)}%</div>
                <div>Stored Energy: {visualization.storage_energy_kwh.toFixed(1)} kWh</div>
                <div>
                  Location: ({visualization.storage_coordinates.x_m}m,{" "}
                  {visualization.storage_coordinates.z_m}m)
                </div>
              </div>
            )}

            {inspected.kind === "orc" && (
              <div style={{ marginTop: "8px", lineHeight: 1.55, color: "#cbd5e1" }}>
                <div>Status: {visualization.orc_operating_status}</div>
                <div>Net Output: {visualization.orc_electrical_output_kw.toFixed(1)} kW</div>
                <div>
                  Location: ({visualization.orc_coordinates.x_m}m,{" "}
                  {visualization.orc_coordinates.z_m}m)
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Color Legend */}
      <div
        style={{
          alignSelf: "flex-start",
          background: "rgba(15, 23, 42, 0.84)",
          border: "1px solid rgba(148, 163, 184, 0.25)",
          borderRadius: "8px",
          padding: "6px 10px",
          color: "#cbd5e1",
          fontSize: "11px",
          display: "flex",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <span>🟢 Internal Reuse</span>
        <span>🟠 Heat Supply / Charge</span>
        <span>🔵 Cool Return / Discharge</span>
        <span>🟣 To ORC</span>
        <span>⚪ Rejected / Idle</span>
        <span style={{ color: "#94a3b8" }}>Click any facility, HX, pipe, tank, or ORC to inspect</span>
      </div>
    </div>
  );
}
