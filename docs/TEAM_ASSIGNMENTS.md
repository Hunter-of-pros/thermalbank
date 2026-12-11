# ThermalBank Team Assignments & Deliverables

| Member | Role | Owned Paths | Core Deliverables |
| :--- | :--- | :--- | :--- |
| **Member 1** | Frontend Development | `frontend/src/` (except `digital-twin/`) | Dashboard, app layout & navigation, factory/heat CRUD UI, simulation controls, Recharts metrics, API client (`src/services/apiClient.ts`) |
| **Member 2** | Backend & Database | `backend/` | FastAPI application, PostgreSQL + SQLAlchemy schema, Pydantic validation, CRUD + simulation/AI REST endpoints, OpenAPI alignment |
| **Member 3** | AI/ML & Optimization | `ai-engine/` | Heat-source/demand matching, constrained allocation optimizer, 1–168h heat demand forecasting, recommendation engine, unit tests |
| **Member 4** | 3D & Thermal Simulation | `frontend/src/digital-twin/` & `simulation-engine/` | React Three Fiber 3D industrial park, animated heat flows, Python recovery/transfer/storage/ORC/energy-balance physics & `run_simulation()` |

## Member Deliverables Checklist

### Member 1 — Frontend (`frontend/src/`)
- [ ] Layout shell, navigation, and shared error/loading state handling (`ApiLoadingState<T>`).
- [ ] Factory, Heat Source, Heat Demand, Storage, and ORC configuration forms.
- [ ] Simulation runner & scenario comparison views using Recharts.
- [ ] Mount Member 4's `IndustrialParkScene` passing `DigitalTwinCanvasProps`.

### Member 2 — Backend & Database (`backend/`)
- [ ] SQLAlchemy models and database migrations for factories, sources, demands, storage, ORC, and simulation runs.
- [ ] Seed loader importing [`shared/sample-data/industrial-park.json`](file:///Users/apple/Desktop/thermalbank/shared/sample-data/industrial-park.json).
- [ ] Implementation of all 27 endpoints in [`shared/contracts/openapi.yaml`](file:///Users/apple/Desktop/thermalbank/shared/contracts/openapi.yaml).
- [ ] Service layer wiring `simulation-engine` and `ai-engine` without duplicating their logic.

### Member 3 — AI/ML & Optimization (`ai-engine/`)
- [ ] `match_heat_sources_and_demands()` scoring feasible source-demand pairs.
- [ ] `optimize_heat_allocation()` ensuring zero double-allocation across sources.
- [ ] `forecast_heat_demand()` generating bounded 1–168h predictions.
- [ ] `generate_recommendations()` grounded in calculated simulation results.

### Member 4 — 3D & Thermal Simulation (`simulation-engine/` + `frontend/src/digital-twin/`)
- [ ] `recovery.py`, `transfer.py`, `storage.py`, `orc.py`, `energy_balance.py`, and `simulation.py`.
- [ ] `run_simulation()` returning `SimulationResultData` with `is_balanced == True` and populated `VisualizationDataModel`.
- [ ] 3D factory models (cement, steel, textile, food processing), central storage bank, ORC unit, and animated flows driven strictly by `VisualizationData`.
