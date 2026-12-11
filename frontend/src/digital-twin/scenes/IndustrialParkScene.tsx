import { Canvas } from "@react-three/fiber";
import { useEffect, useState } from "react";
import { CameraAndLightingRig } from "../components/CameraAndLightingRig";
import { EquipmentInspectorOverlay } from "../components/EquipmentInspectorOverlay";
import { FactoryFacility } from "../components/FactoryFacility";
import { HeatFlowPipe } from "../components/HeatFlowPipe";
import { IndustrialEnvironment } from "../components/IndustrialEnvironment";
import { ORCPowerUnit } from "../components/ORCPowerUnit";
import { ThermalStorageTank } from "../components/ThermalStorageTank";
import type {
  Coordinates,
  DigitalTwinCanvasProps,
  Factory3DNode,
  InspectedEntity,
} from "../types";

const STANDBY_COORDS_STORAGE: Coordinates = { x_m: 0, y_m: 0, z_m: 0 };
const STANDBY_COORDS_ORC: Coordinates = { x_m: 25, y_m: 0, z_m: -15 };
const STANDBY_FACTORIES: Factory3DNode[] = [
  {
    factory_id: "standby-cement",
    name: "Cement Facility (Standby)",
    factory_type: "cement",
    coordinates: { x_m: -120, y_m: 0, z_m: -60 },
    waste_heat_kw: 0,
    demand_kw: 0,
    status: "idle",
  },
  {
    factory_id: "standby-steel",
    name: "Steel Facility (Standby)",
    factory_type: "steel",
    coordinates: { x_m: 120, y_m: 0, z_m: -75 },
    waste_heat_kw: 0,
    demand_kw: 0,
    status: "idle",
  },
  {
    factory_id: "standby-textile",
    name: "Textile Facility (Standby)",
    factory_type: "textile",
    coordinates: { x_m: -90, y_m: 0, z_m: 95 },
    waste_heat_kw: 0,
    demand_kw: 0,
    status: "idle",
  },
  {
    factory_id: "standby-food",
    name: "Food Facility (Standby)",
    factory_type: "food_processing",
    coordinates: { x_m: 100, y_m: 0, z_m: 90 },
    waste_heat_kw: 0,
    demand_kw: 0,
    status: "idle",
  },
];

/**
 * Root 3D Digital Twin entry point (owned by Member 4).
 * Consumes `visualization` strictly from SimulationResult.visualization.
 */
export function IndustrialParkScene({
  visualization,
  selectedFactoryId = null,
  onSelectFactory,
  showRejectedHeat = true,
  isLoading = false,
}: DigitalTwinCanvasProps) {
  const [inspected, setInspected] = useState<InspectedEntity>(
    selectedFactoryId ? { kind: "factory", factoryId: selectedFactoryId } : null,
  );

  useEffect(() => {
    if (selectedFactoryId) {
      setInspected({ kind: "factory", factoryId: selectedFactoryId });
    } else if (selectedFactoryId === null) {
      setInspected((prev) => (prev?.kind === "factory" ? null : prev));
    }
  }, [selectedFactoryId]);

  useEffect(() => {
    setInspected((prev) => {
      if (!prev || !visualization) return null;
      if (prev.kind === "pipe") {
        const exists = visualization.flows.some((fl) => fl.flow_id === prev.flowId);
        return exists ? prev : null;
      }
      if (prev.kind === "factory" || prev.kind === "heat_exchanger") {
        const exists = visualization.factories.some((f) => f.factory_id === prev.factoryId);
        return exists ? prev : null;
      }
      return prev;
    });
  }, [visualization]);

  const factories = visualization ? visualization.factories : STANDBY_FACTORIES;
  const visibleFlows = visualization
    ? visualization.flows.filter(
        (fl) => showRejectedHeat || fl.flow_type !== "rejected",
      )
    : [];

  const isCharging = visibleFlows.some(
    (fl) => fl.flow_type === "to_storage" && fl.flow_status !== "idle" && fl.heat_flow_power_kw > 0.1,
  );
  const isDischarging = visibleFlows.some(
    (fl) => fl.flow_type === "from_storage" && fl.flow_status !== "idle" && fl.heat_flow_power_kw > 0.1,
  );

  const handleFactorySelect = (factoryId: string) => {
    setInspected({ kind: "factory", factoryId });
    if (visualization) {
      onSelectFactory?.(factoryId);
    }
  };

  return (
    <div style={{ position: "relative", width: "100%", height: "100%", minHeight: "480px" }}>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 145, 240], fov: 45, near: 1, far: 2500 }}
        onPointerMissed={() => setInspected(null)}
      >
        <CameraAndLightingRig />
        <IndustrialEnvironment />

        {factories.map((node) => (
          <FactoryFacility
            key={node.factory_id}
            node={node}
            isSelected={
              inspected?.kind === "factory" && inspected.factoryId === node.factory_id
            }
            isHeatExchangerSelected={
              inspected?.kind === "heat_exchanger" && inspected.factoryId === node.factory_id
            }
            onSelect={handleFactorySelect}
            onSelectHeatExchanger={(factoryId, label) =>
              setInspected({ kind: "heat_exchanger", factoryId, label })
            }
          />
        ))}

        <ThermalStorageTank
          coordinates={
            visualization ? visualization.storage_coordinates : STANDBY_COORDS_STORAGE
          }
          fillPct={visualization ? visualization.storage_fill_pct : 0}
          energyKwh={visualization ? visualization.storage_energy_kwh : 0}
          isCharging={isCharging}
          isDischarging={isDischarging}
          isSelected={inspected?.kind === "storage"}
          onSelect={() => setInspected({ kind: "storage" })}
        />

        <ORCPowerUnit
          coordinates={
            visualization ? visualization.orc_coordinates : STANDBY_COORDS_ORC
          }
          operatingStatus={visualization ? visualization.orc_operating_status : "offline"}
          electricalOutputKw={visualization ? visualization.orc_electrical_output_kw : 0}
          isSelected={inspected?.kind === "orc"}
          onSelect={() => setInspected({ kind: "orc" })}
        />

        {visibleFlows.map((flow) => (
          <HeatFlowPipe
            key={flow.flow_id}
            flow={flow}
            isSelected={inspected?.kind === "pipe" && inspected.flowId === flow.flow_id}
            onSelect={(flowId) => setInspected({ kind: "pipe", flowId })}
          />
        ))}
      </Canvas>

      <EquipmentInspectorOverlay
        visualization={visualization}
        inspected={inspected}
        isLoading={isLoading}
        onClose={() => setInspected(null)}
      />
    </div>
  );
}

export default IndustrialParkScene;
