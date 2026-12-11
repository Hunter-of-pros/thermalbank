# Backend & Simulation ↔ AI Engine Contract

**Owner of AI Engine**: Member 3 (`ai-engine/`)
**Callers**: Member 2 (`backend/app/services/`)

## 1. Purpose

The `ai-engine` provides heat-source/demand matching, constrained allocation optimization, time-series demand forecasting, and actionable recommendations. It consumes validated factory, source, demand, storage, ORC, and simulation outputs; it NEVER persists to the database and NEVER overrides physical conservation laws.

## 2. Stable Python Interfaces

### A. Heat Matching (`ai-engine/matching/`)
```python
def match_heat_sources_and_demands(
    factories: list[FactoryData],
    heat_sources: list[HeatSourceData],
    heat_demands: list[HeatDemandData],
    min_temp_approach_c: float,
    max_distance_m: float,
    pipe_loss_per_100m_pct: float,
) -> AIMatchResultData:
    ...
```
- **API Endpoint**: `POST /api/v1/ai/match-heat`
- **Rules**: Only pairs where `source.temperature_c - min_temp_approach_c >= demand.required_temperature_c` and Euclidean 3D distance `<= max_distance_m` may receive a positive `match_score`.

### B. Smart Heat Allocation Optimization (`ai-engine/optimization/`)
```python
def optimize_heat_allocation(
    factories: list[FactoryData],
    heat_sources: list[HeatSourceData],
    heat_demands: list[HeatDemandData],
    storage_config: StorageConfigurationData,
    orc_config: ORCConfigurationData,
    settings: SimulationSettingsData,
    objective: Literal["maximize_savings", "minimize_co2", "maximize_heat_recovery"],
) -> AIOptimizeResultData:
    ...
```
- **API Endpoint**: `POST /api/v1/ai/optimize-allocation`
- **Rules**:
  - Total allocated power per `source_id` MUST NOT exceed `source.recoverable_power_kw * source.availability_factor`.
  - Output `allocations` MUST use the exact `HeatAllocation` schema so they can be passed directly into `SimulationRequest.ai_allocations` for physical verification by `simulation-engine`.

### C. Demand Forecasting (`ai-engine/forecasting/`)
```python
def forecast_heat_demand(
    factory: FactoryData,
    demands: list[HeatDemandData],
    horizon_hours: int,
    historical_series: list[dict] | None = None,
    demand_id: UUID | None = None,
) -> ForecastResultData:
    ...
```
- **API Endpoint**: `POST /api/v1/ai/forecast`
- **Rules**: `1 <= horizon_hours <= 168`. Every `ForecastPoint` MUST satisfy `0 <= lower_bound_kw <= predicted_demand_kw <= upper_bound_kw`.

### D. Intelligent Recommendations (`ai-engine/recommendations/`)
```python
def generate_recommendations(
    factories: list[FactoryData],
    heat_sources: list[HeatSourceData],
    heat_demands: list[HeatDemandData],
    simulation_result: SimulationResultData | None = None,
    category_filter: RecommendationCategory | None = None,
) -> list[RecommendationData]:
    ...
```
- **API Endpoint**: `GET /api/v1/recommendations`
- **Rules**: Consumes calculated thermal metrics from `simulation_result` (when provided) rather than inventing conflicting thermal calculations.

## 3. Division of Authority: AI Engine vs. Simulation Engine

- **AI Engine decides *what should be tried***: generates ranked `HeatAllocation[]` proposals optimizing cost, CO2, or recovery.
- **Simulation Engine decides *what physically happens***: enforces thermodynamic constraints, piping losses, storage SoC dynamics, ORC part-load curves, and strict energy conservation.
- **No Dual Allocation**: Neither module may allocate the same `HeatSource` capacity twice. `AIOptimizeResult.allocations` must sum to `<= available_recoverable_power_kw` per source before returning, and `simulation-engine` verifies this invariant.
