# ThermalBank Shared Data Models & Conventions

All modules (`frontend`, `backend`, `ai-engine`, `simulation-engine`, and `digital-twin`) MUST conform to the schemas defined in [`openapi.yaml`](file:///Users/apple/Desktop/thermalbank/shared/contracts/openapi.yaml).

## 1. Global Conventions

| Convention | Rule | Example |
| :--- | :--- | :--- |
| Persistent IDs | UUID v4 string (`format: uuid`) | `"11111111-1111-4111-8111-111111111101"` |
| Field Naming | `snake_case` across JSON, Python, and TypeScript DTOs | `recoverable_power_kw` |
| Thermal Power | Kilowatts (`kW`), suffix `_kw` | `thermal_power_kw: 4500.0` |
| Thermal Energy | Kilowatt-hours (`kWh`), suffix `_kwh` | `capacity_kwh: 25000.0` |
| Temperature | Degrees Celsius (`°C`), suffix `_c` | `temperature_c: 340.0` |
| Duration | Hours (`h`), suffix `_hours` | `duration_hours: 24.0` |
| Distances | Meters (`m`), suffix `_m` | `distance_m: 320.5` |
| Percentages | `0.0` to `100.0`, suffix `_pct` | `storage_fill_pct: 64.5` |
| Ratios / Factors | `0.0` to `1.0` | `availability_factor: 0.95` |
| Timestamps | ISO 8601 UTC (`format: date-time`) | `"2026-12-11T13:00:00Z"` |

## 2. Core Domain Entities

1. **`Factory`**: Represents an industrial site (`cement`, `steel`, `textile`, `food_processing`) with `coordinates`, `operating_schedule`, and `role` (`producer`, `consumer`, `prosumer`).
2. **`HeatSource`**: A waste heat stream attached to a `Factory`. Constraint: `0 <= recoverable_power_kw <= thermal_power_kw` and `0 <= min_recoverable_temp_c < temperature_c`.
3. **`HeatDemand`**: A thermal process sink attached to a `Factory`. Includes `required_power_kw`, `required_temperature_c`, optional `max_temperature_c`, `priority` (1 = highest, 5 = lowest), and `flexible` flag.
4. **`StorageConfiguration`**: Central thermal energy storage parameters, capacity (`capacity_kwh`), state-of-charge bounds (`min_soc_pct < max_soc_pct`), charge/discharge power limits, round-trip efficiencies, and 3D coordinates.
5. **`ORCConfiguration`**: Organic Rankine Cycle electricity generator parameters, working fluid, temperature thresholds, thermal input bounds, electrical efficiency, parasitic load, and 3D coordinates.
6. **`SimulationSettings`**: Global simulation horizon (`duration_hours`, `timestep_hours`), ambient temperature, piping loss factor (`pipe_loss_per_100m_pct`), pinch delta-T (`min_temp_approach_c`), economic/CO2 factors, and `optimization_mode`.
7. **`SimulationRequest`**: Input payload for `POST /simulation/run` and `run_simulation()`.
8. **`SimulationResult`**: Complete conserved simulation output, including `EnergyBalance`, `HeatAllocation[]`, `HeatTransfer[]`, `StorageSimulationSummary`, `ORCSimulationSummary`, `SimulationTimestep[]`, and `VisualizationData`.
9. **`HeatAllocation`**: Atomic heat routing decision from one `HeatSource` to one target (`internal_reuse`, `factory_transfer`, `thermal_storage`, `orc_unit`, or `rejected`).
10. **`EnergyBalance`**: Aggregate thermodynamic accounting across the entire run with explicit `conservation_residual_kwh` and `is_balanced` flag.
11. **`HeatTransfer`**: Inter-factory pipeline transfer record detailing `sent_power_kw`, `pipe_loss_kw`, and `delivered_power_kw`.
12. **`Recommendation`**: Actionable AI insight with estimated heat recovery (`kWh`), cost savings (`USD`), and CO2 reduction (`kg`).
13. **`ForecastResult`**: Multi-horizon (`1..168` hours) demand forecast time series with prediction intervals.

## 3. Energy Conservation Rules (Non-Negotiable)

1. **No Double Allocation**: For every `HeatSource` $s$ at every timestep $t$, the sum of allocated power across all targets MUST NOT exceed its available recoverable power:
   $$\sum_{a \in \text{Allocations}(s, t)} a.\text{allocated\_power\_kw} \le s.\text{recoverable\_power\_kw} \times s.\text{availability\_factor} \times f.\text{operating\_schedule.capacity\_factor}$$
2. **Storage Bounds**: Stored thermal energy $E(t)$ MUST always satisfy:
   $$\text{capacity\_kwh} \times \frac{\text{min\_soc\_pct}}{100} \le E(t) \le \text{capacity\_kwh} \times \frac{\text{max\_soc\_pct}}{100}$$
3. **Global Energy Balance**:
   $$\text{total\_recoverable\_heat\_kwh} = \text{internal\_reuse\_kwh} + \text{transferred\_heat\_sent\_kwh} + \text{storage\_charged\_kwh} + \text{orc\_thermal\_input\_kwh} + \text{rejected\_heat\_kwh} + \epsilon$$
   where $|\epsilon| = |\text{conservation\_residual\_kwh}| \le 10^{-3}\text{ kWh}$.
4. **ORC Energy Balance**:
   $$\text{orc\_thermal\_input\_kwh} = \text{electricity\_generated\_kwh} + \text{orc\_rejected\_heat\_kwh} + \text{parasitic\_and\_conversion\_losses}$$
   specifically: $\text{net\_electricity\_kwh} + \text{orc\_rejected\_heat\_kwh} \le \text{orc\_thermal\_input\_kwh}$.

## 4. Single Source of Truth

- **TypeScript types**: [`shared/types/frontend-types.ts`](file:///Users/apple/Desktop/thermalbank/shared/types/frontend-types.ts) is generated/validated directly from `openapi.yaml`. Neither Member 1 (`frontend/src/`) nor Member 4 (`frontend/src/digital-twin/`) may redefine domain models.
- **Pydantic schemas**: [`backend/app/schemas/`](file:///Users/apple/Desktop/thermalbank/backend/app/schemas/) mirrors `openapi.yaml` 1:1.
- **Validation**: Run `python3 shared/scripts/validate_contracts.py` before committing any contract change.
