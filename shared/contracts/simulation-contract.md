# Backend ↔ Simulation Engine Contract

**Owner of Simulation Engine**: Member 4 (`simulation-engine/thermalbank_engine/`)
**Caller**: Member 2 (`backend/app/services/`)

## 1. Purpose

The `simulation-engine` is the **sole authority** for thermodynamic calculations, heat recovery, pipeline transfer losses, thermal energy storage dynamics, ORC electricity generation, and global energy balance verification. The backend MUST invoke this engine and MUST NOT duplicate physics calculations.

## 2. Primary Python Interface

```python
from thermalbank_engine.simulation import run_simulation
from thermalbank_engine.contracts import (
    SimulationEngineInput,
    SimulationResultModel,
)

def run_simulation(request: SimulationEngineInput) -> SimulationResultModel:
    ...
```

### Input (`SimulationEngineInput`)
Contains:
- `simulation_id: UUID` (assigned by backend or generated if omitted)
- `scenario_name: str`
- `factories: list[FactoryData]`
- `heat_sources: list[HeatSourceData]`
- `heat_demands: list[HeatDemandData]`
- `storage_config: StorageConfigurationData`
- `orc_config: ORCConfigurationData`
- `settings: SimulationSettingsData`
- `ai_allocations: list[HeatAllocationData] | None` (optional pre-computed allocations from `ai-engine`)
- `include_visualization: bool = True`

> **Note**: When called through the REST API (`POST /api/v1/simulation/run`), Member 2's backend resolves `SimulationRequest.factory_ids`, loads the corresponding `Factory`, `HeatSource`, `HeatDemand`, `StorageConfiguration`, and `ORCConfiguration` rows from PostgreSQL, optionally fetches `ai_allocations` from `ai-engine` if `optimization_mode != "rule_based"` and `ai_allocations` is null, and passes the hydrated `SimulationEngineInput` into `run_simulation()`.

### Output (`SimulationResultModel`)
Maps 1:1 to `SimulationResult` in [`openapi.yaml`](file:///Users/apple/Desktop/thermalbank/shared/contracts/openapi.yaml):
- `simulation_id`, `scenario_name`, `status`, `created_at`, `settings`
- `energy_balance`: `EnergyBalance` with `is_balanced == True` and `abs(conservation_residual_kwh) <= 1e-3`
- `allocations`: validated `list[HeatAllocation]`
- `transfers`: `list[HeatTransfer]`
- `storage_state`: `StorageSimulationSummary`
- `orc_state`: `ORCSimulationSummary`
- `timestep_series`: `list[SimulationTimestep]`
- `visualization`: `VisualizationData | None` (when `include_visualization=True`)

## 3. Standalone Component Interfaces

Used by `POST /storage/simulate` and `POST /orc/simulate`:

- `thermalbank_engine.storage.simulate_storage(storage_config, timestep_hours, charge_power_profile_kw, discharge_power_profile_kw) -> StorageSimulateResult`
- `thermalbank_engine.orc.simulate_orc(orc_config, thermal_input_kw, source_temp_c, duration_hours, ambient_temp_c) -> ORCSimulateResult`
- `thermalbank_engine.recovery.calculate_recoverable_heat(source, ambient_temp_c) -> float`
- `thermalbank_engine.transfer.calculate_pipe_transfer(source, demand, distance_m, pipe_loss_per_100m_pct, min_temp_approach_c) -> HeatTransfer`
- `thermalbank_engine.energy_balance.verify_energy_balance(balance) -> EnergyBalance`

## 4. Ownership of Final Allocation Decision (Simulation Engine vs AI Engine)

1. **AI Engine (`ai-engine`)** proposes candidate allocations (`HeatAllocation[]`) optimized for cost, CO2, or exergy.
2. **Simulation Engine (`simulation-engine`)** is the **final physical validator and executor**:
   - If `ai_allocations` are supplied, the Simulation Engine validates every allocation against available recoverable power, temperature pinch (`source_temp_c - min_temp_approach_c >= required_temp_c`), and storage/ORC capacity limits.
   - Any excess or physically infeasible allocation is clamped or re-routed to `rejected` so conservation of energy is **never** violated.
   - If `ai_allocations` is `None` (`rule_based` mode), the Simulation Engine runs deterministic merit-order allocation (`internal_reuse` -> `factory_transfer` -> `thermal_storage` -> `orc_unit` -> `rejected`).
