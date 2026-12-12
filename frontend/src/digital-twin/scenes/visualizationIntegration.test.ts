import { describe, expect, it } from "vitest";
import {
  flowParticleColor,
  flowPowerToParticleSpeed,
  flowPowerToPipeRadius,
  isFlowActive,
  orcStatusColor,
} from "../animations/flowVisuals";
import type { DigitalTwinCanvasProps, VisualizationData } from "../types";

/**
 * Verifies the 3D digital twin prop & animation encoders consume agreed
 * VisualizationData payloads without inventing heat values.
 */
describe("Phase 7 VisualizationData integration", () => {
  const sampleVisualization: VisualizationData = {
    simulation_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    timestamp: "2026-12-11T14:50:00Z",
    storage_fill_pct: 68.4,
    storage_energy_kwh: 13680,
    storage_coordinates: { x_m: 0, y_m: 0, z_m: 0 },
    orc_operating_status: "generating",
    orc_electrical_output_kw: 412.5,
    orc_coordinates: { x_m: 25, y_m: 0, z_m: -15 },
    factories: [
      {
        factory_id: "11111111-1111-4111-8111-111111111101",
        name: "Atlas Cement Works (Simulated)",
        factory_type: "cement",
        coordinates: { x_m: -120, y_m: 0, z_m: -60 },
        waste_heat_kw: 10500,
        demand_kw: 900,
        status: "active",
      },
      {
        factory_id: "11111111-1111-4111-8111-111111111103",
        name: "LoomCraft Textile Finishing (Simulated)",
        factory_type: "textile",
        coordinates: { x_m: -90, y_m: 0, z_m: 95 },
        waste_heat_kw: 0,
        demand_kw: 1400,
        status: "active",
      },
    ],
    flows: [
      {
        flow_id: "f1111111-1111-4111-8111-111111111101",
        source_factory_id: "11111111-1111-4111-8111-111111111101",
        destination_factory_id: "11111111-1111-4111-8111-111111111101",
        destination_entity_id: "d1111111-1111-4111-8111-111111111101",
        heat_flow_power_kw: 900,
        flow_type: "internal_reuse",
        flow_status: "active",
        source_coordinates: { x_m: -120, y_m: 0, z_m: -60 },
        destination_coordinates: { x_m: -120, y_m: 0, z_m: -60 },
        temperature_c: 360,
      },
      {
        flow_id: "f1111111-1111-4111-8111-111111111102",
        source_factory_id: "11111111-1111-4111-8111-111111111101",
        destination_factory_id: "11111111-1111-4111-8111-111111111103",
        destination_entity_id: "d1111111-1111-4111-8111-111111111102",
        heat_flow_power_kw: 1434,
        flow_type: "inter_factory_transfer",
        flow_status: "active",
        source_coordinates: { x_m: -120, y_m: 0, z_m: -60 },
        destination_coordinates: { x_m: -90, y_m: 0, z_m: 95 },
        temperature_c: 360,
      },
      {
        flow_id: "f1111111-1111-4111-8111-111111111103",
        source_factory_id: "11111111-1111-4111-8111-111111111101",
        destination_factory_id: null,
        destination_entity_id: "44444444-4444-4444-8444-444444444401",
        heat_flow_power_kw: 1500,
        flow_type: "to_storage",
        flow_status: "active",
        source_coordinates: { x_m: -120, y_m: 0, z_m: -60 },
        destination_coordinates: { x_m: 0, y_m: 0, z_m: 0 },
        temperature_c: 360,
      },
      {
        flow_id: "f1111111-1111-4111-8111-111111111104",
        source_factory_id: "11111111-1111-4111-8111-111111111101",
        destination_factory_id: null,
        destination_entity_id: "55555555-5555-4555-8555-555555555501",
        heat_flow_power_kw: 2500,
        flow_type: "to_orc",
        flow_status: "active",
        source_coordinates: { x_m: -120, y_m: 0, z_m: -60 },
        destination_coordinates: { x_m: 25, y_m: 0, z_m: -15 },
        temperature_c: 274,
      },
      {
        flow_id: "f1111111-1111-4111-8111-111111111105",
        source_factory_id: "11111111-1111-4111-8111-111111111101",
        destination_factory_id: null,
        destination_entity_id: null,
        heat_flow_power_kw: 1166,
        flow_type: "rejected",
        flow_status: "active",
        source_coordinates: { x_m: -120, y_m: 0, z_m: -60 },
        destination_coordinates: { x_m: -120, y_m: 35, z_m: -60 },
        temperature_c: 205,
      },
      {
        flow_id: "f1111111-1111-4111-8111-111111111106",
        source_factory_id: "11111111-1111-4111-8111-111111111101",
        destination_factory_id: "11111111-1111-4111-8111-111111111103",
        destination_entity_id: null,
        heat_flow_power_kw: 0,
        flow_type: "inter_factory_transfer",
        flow_status: "idle",
        source_coordinates: { x_m: -120, y_m: 0, z_m: -60 },
        destination_coordinates: { x_m: -90, y_m: 0, z_m: 95 },
        temperature_c: 100,
      },
    ],
  };

  it("satisfies DigitalTwinCanvasProps and maps all flow types cleanly", () => {
    const props: DigitalTwinCanvasProps = {
      visualization: sampleVisualization,
      selectedFactoryId: null,
      showRejectedHeat: true,
      isLoading: false,
    };
    expect(props.visualization?.factories).toHaveLength(2);

    const activeFlows = sampleVisualization.flows.filter((fl) => isFlowActive(fl));
    const idleFlows = sampleVisualization.flows.filter((fl) => !isFlowActive(fl));
    expect(activeFlows).toHaveLength(5);
    expect(idleFlows).toHaveLength(1);

    // Higher power ORC flow animates faster & renders thicker than internal reuse
    const internal = activeFlows[0];
    const orcFlow = activeFlows[3];
    expect(flowPowerToParticleSpeed(orcFlow.heat_flow_power_kw, orcFlow.flow_status)).toBeGreaterThan(
      flowPowerToParticleSpeed(internal.heat_flow_power_kw, internal.flow_status),
    );
    expect(flowPowerToPipeRadius(orcFlow.heat_flow_power_kw)).toBeGreaterThan(
      flowPowerToPipeRadius(internal.heat_flow_power_kw),
    );
    expect(flowParticleColor(orcFlow.flow_type, orcFlow.temperature_c)).toBe("#fb923c");
    expect(orcStatusColor(sampleVisualization.orc_operating_status)).toBe("#22c55e");
  });
});
