# ThermalBank Module Integration Guide

This document defines exactly how the four modules communicate without coupling to each other's internal implementation.

## 1. Frontend ↔ Backend

- **Transport**: REST JSON over `http://localhost:8000/api/v1` via [`frontend/src/services/apiClient.ts`](file:///Users/apple/Desktop/thermalbank/frontend/src/services/apiClient.ts).
- **Types**: Both sides share exact DTOs generated from `openapi.yaml` (`shared/types/frontend-types.ts` ↔ `backend/app/schemas/domain.py`).
- **Loading & Simulation States**:
  - Frontend wraps async requests in `ApiLoadingState<T>` (`{ data, isLoading, error }`).
  - Simulation execution (`POST /simulation/run`) is synchronous for standard 24h runs and returns `SimulationResult` with `status: "completed" | "failed"`.
- **Error Handling**: Non-2xx responses return `ErrorResponse` (`error_code`, `message`, `details`), parsed into `ApiClientError(status, payload)` by `apiClient.ts`.

## 2. Backend ↔ Simulation Engine

- **Contract**: [`shared/contracts/simulation-contract.md`](file:///Users/apple/Desktop/thermalbank/shared/contracts/simulation-contract.md)
- **Call Pattern**:
  1. Backend loads active `Factory`, `HeatSource`, `HeatDemand`, `StorageConfiguration`, and `ORCConfiguration` entities from PostgreSQL.
  2. Backend constructs `SimulationEngineInput` and calls `thermalbank_engine.simulation.run_simulation(request)`.
  3. Simulation Engine returns `SimulationResultData` (verified for energy conservation).
  4. Backend persists the simulation summary and returns `SimulationResult` JSON to the client.

## 3. Backend ↔ AI Engine

- **Contract**: [`shared/contracts/ai-contract.md`](file:///Users/apple/Desktop/thermalbank/shared/contracts/ai-contract.md)
- **Call Pattern**:
  - `POST /ai/match-heat` -> `matching.match_heat_sources_and_demands(...)`
  - `POST /ai/optimize-allocation` -> `optimization.optimize_heat_allocation(...)`
  - `POST /ai/forecast` -> `forecasting.forecast_heat_demand(...)`
  - `GET /recommendations` -> `recommendations.generate_recommendations(...)`

## 4. Simulation Engine ↔ AI Engine (Allocation Authority)

- **AI Engine** computes optimized candidate `HeatAllocation[]` proposals using validated factory/source/demand data.
- **Simulation Engine** owns physical truth: when `SimulationRequest.ai_allocations` is provided (or when Backend calls `ai-engine` for `optimization_mode != "rule_based"`), `simulation-engine` validates capacity, pinch temperature, and storage/ORC limits, clamping infeasible flows to `rejected` so energy conservation is strictly preserved.

## 5. Backend → Frontend → 3D Digital Twin

- **Contract**: [`shared/contracts/visualization-contract.md`](file:///Users/apple/Desktop/thermalbank/shared/contracts/visualization-contract.md)
- **Data Flow**:
  1. `simulation-engine` constructs `VisualizationDataModel` from computed flows, coordinates, storage fill %, and ORC status.
  2. `backend` includes it at `SimulationResult.visualization`.
  3. `frontend/src/` passes `result.visualization` directly to `<IndustrialParkScene visualization={...} />` via `DigitalTwinCanvasProps`.
  4. `frontend/src/digital-twin/` renders 3D factories, animated thermal flows, storage tank fill level, and ORC turbine status without inventing values.
