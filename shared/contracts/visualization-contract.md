# Backend ↔ Frontend ↔ 3D Digital Twin Visualization Contract

**Producers**: Member 4 (`simulation-engine`) generates `VisualizationData`; Member 2 (`backend`) serves it inside `SimulationResult.visualization`.
**Transport**: Member 1 (`frontend/src/services/`) fetches `SimulationResult` via `POST /api/v1/simulation/run` or `GET /api/v1/simulation/{simulation_id}`.
**Consumer**: Member 4 (`frontend/src/digital-twin/`) renders the 3D scene purely from `VisualizationData`.

## 1. Golden Rule

The 3D digital twin (`frontend/src/digital-twin/`) MUST **never** invent, hardcode, or independently calculate thermal power, pipe loss, storage fill percentage, or ORC status. All displayed numbers and animation speeds/colors MUST derive directly from the `VisualizationData` object produced by `simulation-engine`.

## 2. `VisualizationData` Schema Summary

Defined formally in [`openapi.yaml`](file:///Users/apple/Desktop/thermalbank/shared/contracts/openapi.yaml) and [`frontend-types.ts`](file:///Users/apple/Desktop/thermalbank/shared/types/frontend-types.ts):

```ts
export interface VisualizationData {
  simulation_id: string;
  timestamp: string;
  storage_fill_pct: number;          // 0..100
  storage_energy_kwh: number;        // >= 0
  storage_coordinates: Coordinates;  // { x_m, y_m, z_m }
  orc_operating_status: ORCOperatingStatus; // "offline" | "standby" | "generating" | "overloaded"
  orc_electrical_output_kw: number;  // >= 0
  orc_coordinates: Coordinates;      // { x_m, y_m, z_m }
  factories: Factory3DNode[];
  flows: VisualizationFlow[];
}
```

### Required `VisualizationFlow` Fields
Every flow arrow/pipe particle stream in the 3D scene carries:
- `flow_id`: UUID
- `source_factory_id`: UUID
- `destination_factory_id`: UUID | null (null when destination is central storage, ORC unit, or ambient rejection)
- `destination_entity_id`: UUID | null (ID of target demand, storage unit, or ORC unit)
- `heat_flow_power_kw`: number (>= 0)
- `flow_type`: `"internal_reuse" | "inter_factory_transfer" | "to_storage" | "from_storage" | "to_orc" | "rejected"`
- `flow_status`: `"active" | "congested" | "idle" | "loss_warning"`
- `source_coordinates`: `Coordinates` (`x_m`, `y_m`, `z_m` in 3D scene)
- `destination_coordinates`: `Coordinates` (`x_m`, `y_m`, `z_m` in 3D scene)
- `temperature_c`: number

## 3. Frontend ↔ Digital Twin Component Prop Contract

Member 1's dashboard/pages mount Member 4's root 3D component using this exact prop interface:

```ts
export interface DigitalTwinCanvasProps {
  visualization: VisualizationData | null;
  selectedFactoryId?: string | null;
  onSelectFactory?: (factoryId: string) => void;
  showRejectedHeat?: boolean;
  isLoading?: boolean;
}
```

- When `visualization === null` and `isLoading === true`: render a neutral loading/standby 3D industrial park layout without fabricated heat flows.
- Flow particle velocity and pipe thickness scale monotonically with `heat_flow_power_kw`.
- Color encoding maps deterministically to `temperature_c` and `flow_type`.
