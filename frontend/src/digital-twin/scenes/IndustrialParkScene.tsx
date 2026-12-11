import type { DigitalTwinCanvasProps } from "../types";

/**
 * Root 3D Digital Twin entry point (owned by Member 4).
 * Consumes `visualization` strictly from SimulationResult.visualization.
 * Member 1 mounts this component and passes DigitalTwinCanvasProps.
 */
export function IndustrialParkScene(props: DigitalTwinCanvasProps) {
  void props;
  throw new Error(
    "IndustrialParkScene is a scaffold stub. Member 4 implements React Three Fiber rendering here.",
  );
}
