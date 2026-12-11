# ThermalBank Synthetic Dataset Integration Guide

> **Data Provenance:** Every record is labeled `data_classification = SYNTHETIC_NOT_MEASURED` and `data_source = THERMALBANK_SYNTHETIC_GENERATOR`. Keep this distinction intact and never use synthetic records as proof of real-world AI forecasting accuracy.

## 1. Loading the CSV Files

```python
import pandas as pd
from pathlib import Path

data_dir = Path("thermalbank_synthetic_data/data")
factories = pd.read_csv(data_dir / "factory_scenarios.csv")
hourly = pd.read_csv(data_dir / "hourly_industrial_data.csv", parse_dates=["timestamp"])
scenarios = pd.read_csv(data_dir / "scenario_catalog.csv")
storage_orc = pd.read_csv(data_dir / "storage_orc_options.csv")
assumptions = pd.read_csv(data_dir / "assumptions.csv")
```

## 2. Reading the Excel Workbook

```python
excel_path = "thermalbank_synthetic_data/excel/ThermalBank_Synthetic_Industrial_Data.xlsx"
factories_xl = pd.read_excel(excel_path, sheet_name="Factory_Scenarios")
hourly_xl = pd.read_excel(excel_path, sheet_name="Hourly_30_Days")
```

Sheets: `Factory_Scenarios`, `Hourly_30_Days`, `Scenario_Catalog`, `Storage_ORC`, `Assumptions`.

## 3. Validating Factory Records

Use `validate_factory_dataframe(df)` from `tests/test_synthetic_fixtures.py` (or equivalent Pydantic/schema checks). **Do not silently fill missing values**—raise an error if any required field is `NaN` or any temperature/power/demand value is negative.

## 4. Using the Hourly Dataset for Development Tests

Filter `hourly_industrial_data.csv` by `factory_id` and `timestamp` to build `historical_series` inputs for `ai-engine/forecasting/` (`forecast_heat_demand`) or to test time-varying load/maintenance behavior.

## 5. Testing Matching and Optimization

Map `factory_scenarios.csv` rows to `ai-engine/contracts.py` dataclasses (`FactoryData`, `HeatSourceData`, `HeatDemandData`) and call:
- `match_heat_sources_and_demands(...)` (`POST /api/v1/ai/match-heat`)
- `optimize_heat_allocation(...)` (`POST /api/v1/ai/optimize-allocation`)

Pass resulting `HeatAllocation` proposals to `simulation-engine` (`run_simulation`) for physical validation. Do not duplicate physics calculations in `ai-engine`.

## 6. Replacing Synthetic Records with Measured Industrial Data

1. Keep the exact same column names and units (`C`, `kW`, `kWh_th`, decimal `latitude`/`longitude`).
2. Update `data_classification` to your measured classification (e.g., `MEASURED_PLANT_DATA`) and `data_source` to the metering/SCADA source.
3. Point your loader path to the measured CSV/DB export—no changes to `ai-engine` algorithms are required.
