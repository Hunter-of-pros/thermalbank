"""Phase 5: Unified AI Engine Orchestration Pipeline.

Coordinates:
  1. Input validation & provenance checks
  2. Phase 1: Heat source-demand matching
  3. Phase 2: Multi-factory hourly heat allocation optimization
  4. Phase 4: Industrial heat-demand forecasting
  5. Phase 3: TES and ORC recommendations (informed by Phase 1, 2, and 4)
  6. Simulation-engine boundary adapter (never claims physical validation without it)
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Callable

import pandas as pd

from forecasting.phase4_forecaster import ForecastPointRecord, ModelName, forecast_factory_demand
from matching.phase1_matcher import Phase1MatchRecord, screen_factory_heat_matches
from optimization.phase2_optimizer import Phase2OptimizationResult, optimize_hourly_heat_allocation
from recommendations.phase3_advisor import Phase3Result, evaluate_tes_and_orc_opportunities

REQUIRED_FACTORY_COLS = {
    "factory_id",
    "factory_name",
    "industry_type",
    "latitude",
    "longitude",
    "source_temperature_c",
    "available_thermal_power_kw",
    "heat_demand_kw",
    "required_temperature_c",
    "data_classification",
    "data_source",
}

REQUIRED_HOURLY_COLS = {
    "timestamp",
    "factory_id",
    "source_temperature_c",
    "available_thermal_power_kw",
    "heat_demand_kw",
    "required_temperature_c",
    "operating_status",
    "maintenance_status",
    "data_classification",
}


@dataclass(frozen=True)
class UnifiedAIPipelineResult:
    input_validation_status: str
    target_timestamp: str
    data_classification: str
    data_source: str
    matching_results: list[Phase1MatchRecord]
    optimization_result: Phase2OptimizationResult
    forecasts_by_factory: dict[str, list[ForecastPointRecord]]
    recommendations_result: Phase3Result
    unused_surplus_kw: float
    unmet_demand_kw: float
    simulation_validation_status: str
    warnings: tuple[str, ...]
    missing_physical_parameters: tuple[str, ...]


def validate_pipeline_inputs(factories_df: pd.DataFrame, hourly_df: pd.DataFrame) -> None:
    """Validate incoming factory and hourly DataFrames without silent fabrication."""
    if not REQUIRED_FACTORY_COLS.issubset(factories_df.columns):
        missing = sorted(REQUIRED_FACTORY_COLS - set(factories_df.columns))
        raise ValueError(f"Missing required factory columns: {missing}")
    if not REQUIRED_HOURLY_COLS.issubset(hourly_df.columns):
        missing = sorted(REQUIRED_HOURLY_COLS - set(hourly_df.columns))
        raise ValueError(f"Missing required hourly columns: {missing}")

    if factories_df[list(REQUIRED_FACTORY_COLS)].isna().any().any():
        raise ValueError("Missing (NaN) values detected in factories_df; do not silently fill.")
    if hourly_df[list(REQUIRED_HOURLY_COLS)].isna().any().any():
        raise ValueError("Missing (NaN) values detected in hourly_df; do not silently fill.")

    for col in ["source_temperature_c", "available_thermal_power_kw", "heat_demand_kw", "required_temperature_c"]:
        if (factories_df[col] < 0).any() or (hourly_df[col] < 0).any():
            raise ValueError(f"Negative values detected in {col}.")

    parsed_ts = pd.to_datetime(hourly_df["timestamp"], errors="raise")
    if pd.DataFrame({"factory_id": hourly_df["factory_id"], "ts": parsed_ts}).duplicated().any():
        raise ValueError("Duplicate (factory_id, timestamp) records detected in hourly_df.")


def run_ai_pipeline(
    factories_df: pd.DataFrame,
    hourly_df: pd.DataFrame,
    target_timestamp: str | None = None,
    min_temp_approach_c: float = 10.0,
    max_distance_km: float = 35.0,
    orc_min_temp_c: float = 150.0,
    forecast_horizon_hours: int = 6,
    forecast_model: ModelName = "seasonal_naive",
    storage_physics: dict[str, Any] | None = None,
    orc_physics: dict[str, Any] | None = None,
    simulation_validator: Callable[[Phase2OptimizationResult, Phase3Result], str] | None = None,
) -> UnifiedAIPipelineResult:
    """Execute the end-to-end ThermalBank AI Engine pipeline (Phases 1 -> 2 -> 4 -> 3)."""
    # 1. Input validation
    validate_pipeline_inputs(factories_df, hourly_df)
    ts = target_timestamp if target_timestamp is not None else str(hourly_df["timestamp"].iloc[0])
    data_class = str(factories_df["data_classification"].iloc[0])
    data_src = str(factories_df["data_source"].iloc[0])

    # 2. Phase 1: Heat matching
    p1_matches = screen_factory_heat_matches(
        factories_df=factories_df,
        hourly_df=hourly_df,
        min_temp_approach_c=min_temp_approach_c,
        max_distance_km=max_distance_km,
    )

    # 3. Phase 2: Hourly heat allocation optimization
    p2_result = optimize_hourly_heat_allocation(
        factories_df=factories_df,
        hourly_df=hourly_df,
        phase1_matches=p1_matches,
        min_temp_approach_c=min_temp_approach_c,
        max_distance_km=max_distance_km,
        timestamps=[ts],
    )

    # 4. Phase 4: Heat-demand forecasting per factory
    forecasts_by_factory: dict[str, list[ForecastPointRecord]] = {}
    forecast_rows: list[dict[str, Any]] = []
    for fid in factories_df["factory_id"].astype(str).tolist():
        if hourly_df[hourly_df["factory_id"] == fid].empty:
            continue
        pts = forecast_factory_demand(
            hourly_df=hourly_df,
            factory_id=fid,
            horizon_hours=forecast_horizon_hours,
            model_name=forecast_model,
        )
        forecasts_by_factory[fid] = pts
        for pt in pts:
            forecast_rows.append(
                {
                    "timestamp": pt.forecast_timestamp,
                    "factory_id": fid,
                    "source_temperature_c": 0.0,
                    "available_thermal_power_kw": 0.0,
                    "heat_demand_kw": pt.predicted_heat_demand_kw,
                    "required_temperature_c": 0.0,
                    "operating_status": "OPERATING",
                    "maintenance_status": "NORMAL",
                    "data_classification": pt.data_classification,
                }
            )

    # Augment hourly_df with forecasted future demand for Phase 3 TES evaluation
    if forecast_rows:
        augmented_hourly = pd.concat([hourly_df, pd.DataFrame(forecast_rows)], ignore_index=True)
    else:
        augmented_hourly = hourly_df

    # Build compatible consumers map from Phase 1 for Phase 3 TES external demand check
    comp_consumers: dict[str, list[str]] = {}
    for m in p1_matches:
        if m.compatibility_status == "COMPATIBLE":
            comp_consumers.setdefault(m.supplier_factory_id, []).append(m.consumer_factory_id)

    # 5. Phase 3: TES and ORC recommendations
    p3_result = evaluate_tes_and_orc_opportunities(
        factories_df=factories_df,
        hourly_df=augmented_hourly,
        phase2_result=p2_result,
        orc_min_temp_c=orc_min_temp_c,
        min_temp_approach_c=min_temp_approach_c,
        storage_physics=storage_physics,
        orc_physics=orc_physics,
        timestamp=ts,
        compatible_consumers_by_supplier=comp_consumers,
    )

    # 6. Simulation Engine Boundary
    if simulation_validator is not None:
        sim_status = simulation_validator(p2_result, p3_result)
    else:
        sim_status = "NOT_VALIDATED_REQUIRES_SIMULATION_ENGINE"

    missing_params = sorted({p for r in p3_result.recommendations for p in r.missing_parameters})
    warnings: list[str] = []
    if data_class == "SYNTHETIC_NOT_MEASURED":
        warnings.append("SYNTHETIC_NOT_MEASURED: Results are from synthetic development data, not real plant measurements.")
    if sim_status == "NOT_VALIDATED_REQUIRES_SIMULATION_ENGINE":
        warnings.append("Physical validation by simulation-engine is required before acting on recommendations.")

    return UnifiedAIPipelineResult(
        input_validation_status="VALID",
        target_timestamp=ts,
        data_classification=data_class,
        data_source=data_src,
        matching_results=p1_matches,
        optimization_result=p2_result,
        forecasts_by_factory=forecasts_by_factory,
        recommendations_result=p3_result,
        unused_surplus_kw=p2_result.summary.total_unused_surplus_kw,
        unmet_demand_kw=p2_result.summary.total_unmet_demand_kw,
        simulation_validation_status=sim_status,
        warnings=tuple(warnings),
        missing_physical_parameters=tuple(missing_params),
    )
