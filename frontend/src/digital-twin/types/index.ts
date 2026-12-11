/**
 * 3D Digital Twin types re-exported from the shared OpenAPI contract.
 * Owned by Member 4 — consumes VisualizationData from simulation-engine via backend.
 */
export type {
  Coordinates,
  DigitalTwinCanvasProps,
  Factory3DNode,
  FactoryType,
  ORCOperatingStatus,
  TransferStatus,
  VisualizationData,
  VisualizationFlow,
  VisualizationFlowStatus,
  VisualizationFlowType,
} from "../../../../shared/types/frontend-types";

/** Local UI-only inspection target for equipment click selection in the 3D scene. */
export type InspectedEntity =
  | { kind: "factory"; factoryId: string }
  | { kind: "heat_exchanger"; factoryId: string; label: string }
  | { kind: "pipe"; flowId: string }
  | { kind: "storage" }
  | { kind: "orc" }
  | null;
