# ThermalBank System Architecture

ThermalBank is an AI-powered industrial waste heat intelligence, simulation, and optimization platform structured as a four-module monorepo with strict ownership boundaries and centrally governed contracts.

## 1. High-Level System Architecture

```mermaid
flowchart LR
    UI["Frontend UI (Member 1)<br/>React + Vite + TS + Recharts"] -->|"REST JSON (/api/v1)"| API["Backend API & DB (Member 2)<br/>FastAPI + SQLAlchemy + PostgreSQL"]
    UI -->|"DigitalTwinCanvasProps<br/>(VisualizationData)"| Twin["3D Digital Twin (Member 4)<br/>React Three Fiber + Three.js + Drei"]
    API -->|"run_simulation(SimulationEngineInput)"| Sim["Thermal Simulation Engine (Member 4)<br/>Python + NumPy"]
    API -->|"match / optimize / forecast / advise"| AI["AI & Optimization Engine (Member 3)<br/>Python + Pandas + OR-Tools"]
    AI -.->|"Candidate HeatAllocation[]"| Sim
    Sim -.->|"Validated SimulationResult + VisualizationData"| API
```

## 2. Core Architectural Principles

1. **Single Source of Truth**: [`shared/contracts/openapi.yaml`](file:///Users/apple/Desktop/thermalbank/shared/contracts/openapi.yaml) defines all REST routes and domain DTOs. [`shared/types/frontend-types.ts`](file:///Users/apple/Desktop/thermalbank/shared/types/frontend-types.ts) is auto-generated from it.
2. **Physical Conservation Authority**: `simulation-engine` (`thermalbank_engine`) is the sole authority for thermodynamic physics, pipeline heat losses, thermal storage SoC, ORC generation, and energy conservation (`|residual| <= 1e-3 kWh`).
3. **No Duplicate Calculations**: Neither `backend`, `ai-engine`, `frontend`, nor `digital-twin` may re-implement heat recovery, transfer loss, storage dynamics, or ORC equations.
4. **Clear AI vs. Physics Separation**: `ai-engine` proposes optimal allocations and forecasts; `simulation-engine` validates and executes them under physical laws.
5. **Data-Driven 3D Twin**: `frontend/src/digital-twin/` renders exclusively from `SimulationResult.visualization` (`VisualizationData`).

## 3. Technology Stack by Module

| Module | Owner | Stack |
| :--- | :--- | :--- |
| `frontend/src/` (excl. `digital-twin/`) | Member 1 | React, Vite, TypeScript, Tailwind CSS, shadcn/ui, Recharts |
| `backend/` | Member 2 | Python, FastAPI, PostgreSQL, SQLAlchemy, Pydantic v2 |
| `ai-engine/` | Member 3 | Python, NumPy, Pandas, Scikit-learn, Google OR-Tools |
| `simulation-engine/` & `frontend/src/digital-twin/` | Member 4 | Python, NumPy, Three.js, React Three Fiber, Drei |
