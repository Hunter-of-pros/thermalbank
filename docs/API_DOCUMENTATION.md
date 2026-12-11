# ThermalBank API Documentation

**Base URL**: `http://localhost:8000/api/v1`
**Formal Machine-Readable Contract**: [`shared/contracts/openapi.yaml`](file:///Users/apple/Desktop/thermalbank/shared/contracts/openapi.yaml)

All JSON payloads use `snake_case`, UUID v4 identifiers, and engineering units (`kW`, `kWh`, `°C`, `hours`, `meters`, `pct` 0–100).

## Endpoint Summary

| Group | Method | Endpoint | Request Schema | Response Schema | Status Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **System** | `GET` | `/health` | — | `HealthResponse` | `200`, `500` |
| **Factories** | `GET` | `/factories` | Query: `factory_type?`, `is_active?` | `Factory[]` | `200`, `422`, `500` |
| | `GET` | `/factories/{factory_id}` | Path: `factory_id` | `Factory` | `200`, `404`, `422` |
| | `POST` | `/factories` | `FactoryCreate` | `Factory` | `201`, `400`, `422` |
| | `PUT` | `/factories/{factory_id}` | `FactoryUpdate` | `Factory` | `200`, `404`, `422` |
| | `DELETE` | `/factories/{factory_id}` | Path: `factory_id` | — | `204`, `404`, `422` |
| **Heat Sources** | `GET` | `/factories/{factory_id}/heat-sources` | Path: `factory_id` | `HeatSource[]` | `200`, `404` |
| | `POST` | `/factories/{factory_id}/heat-sources` | `HeatSourceCreate` | `HeatSource` | `201`, `400`, `404`, `422` |
| | `PUT` | `/heat-sources/{source_id}` | `HeatSourceUpdate` | `HeatSource` | `200`, `400`, `404`, `422` |
| | `DELETE` | `/heat-sources/{source_id}` | Path: `source_id` | — | `204`, `404` |
| **Heat Demands** | `GET` | `/factories/{factory_id}/heat-demands` | Path: `factory_id` | `HeatDemand[]` | `200`, `404` |
| | `POST` | `/factories/{factory_id}/heat-demands` | `HeatDemandCreate` | `HeatDemand` | `201`, `400`, `404`, `422` |
| | `PUT` | `/heat-demands/{demand_id}` | `HeatDemandUpdate` | `HeatDemand` | `200`, `400`, `404`, `422` |
| | `DELETE` | `/heat-demands/{demand_id}` | Path: `demand_id` | — | `204`, `404` |
| **Simulation** | `POST` | `/simulation/run` | `SimulationRequest` | `SimulationResult` | `200`, `400`, `422`, `500` |
| | `GET` | `/simulation/{simulation_id}` | Path: `simulation_id` | `SimulationResult` | `200`, `404` |
| | `POST` | `/simulation/compare` | `SimulationCompareRequest` | `SimulationCompareResult` | `200`, `400`, `404`, `422` |
| **Thermal Storage** | `GET` | `/storage` | — | `StorageConfiguration` | `200`, `404` |
| | `PUT` | `/storage/config` | `StorageConfigurationUpdate` | `StorageConfiguration` | `200`, `400`, `422` |
| | `POST` | `/storage/simulate` | `StorageSimulateRequest` | `StorageSimulateResult` | `200`, `400`, `422` |
| **ORC** | `GET` | `/orc/config` | — | `ORCConfiguration` | `200`, `404` |
| | `PUT` | `/orc/config` | `ORCConfigurationUpdate` | `ORCConfiguration` | `200`, `400`, `422` |
| | `POST` | `/orc/simulate` | `ORCSimulateRequest` | `ORCSimulateResult` | `200`, `400`, `422` |
| **AI & Recommendations** | `POST` | `/ai/match-heat` | `AIMatchRequest` | `AIMatchResult` | `200`, `400`, `422` |
| | `POST` | `/ai/optimize-allocation` | `AIOptimizeRequest` | `AIOptimizeResult` | `200`, `400`, `422` |
| | `POST` | `/ai/forecast` | `AIForecastRequest` | `ForecastResult` | `200`, `404`, `422` |
| | `GET` | `/recommendations` | Query: `simulation_id?`, `category?` | `Recommendation[]` | `200`, `422` |

## Key Validation & Error Rules

- Every error returns `ErrorResponse` (`{ error_code, message, details }`):
  - `400 Bad Request`: Thermodynamic or conservation violation (e.g., `recoverable_power_kw > thermal_power_kw`).
  - `404 Not Found`: Unknown UUID.
  - `422 Unprocessable Entity`: Schema validation error (types, missing required fields, range violations).
- Detailed request/response schemas and JSON examples for every endpoint are maintained directly in [`shared/contracts/openapi.yaml`](file:///Users/apple/Desktop/thermalbank/shared/contracts/openapi.yaml) and interactively served by FastAPI at `http://localhost:8000/api/v1/docs`.
