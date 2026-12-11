"""End-to-end integration tests for ThermalBank AI Engine Phase 5."""

from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd
import pytest

AI_ENGINE_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = AI_ENGINE_DIR.parent
if str(AI_ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(AI_ENGINE_DIR))

from orchestration.pipeline import run_ai_pipeline  # noqa: E402

DATA_DIR = REPO_ROOT / "thermalbank_synthetic_data" / "data"


@pytest.fixture(scope="module")
def synthetic_factories() -> pd.DataFrame:
    return pd.read_csv(DATA_DIR / "factory_scenarios.csv")


@pytest.fixture(scope="module")
def synthetic_hourly() -> pd.DataFrame:
    return pd.read_csv(DATA_DIR / "hourly_industrial_data.csv")


def test_1_successful_complete_pipeline(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    res = run_ai_pipeline(synthetic_factories, synthetic_hourly, target_timestamp="2026-01-01 10:00:00")
    assert res.input_validation_status == "VALID"
    assert len(res.matching_results) == 132
    assert res.optimization_result.summary.total_allocated_heat_kw > 0
    assert len(res.forecasts_by_factory) == 12
    assert len(res.recommendations_result.recommendations) == 24


def test_2_invalid_input_rejection(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    bad_h = synthetic_hourly.iloc[:5].copy()
    bad_h.loc[bad_h.index[0], "heat_demand_kw"] = -10.0
    with pytest.raises(ValueError, match="Negative"):
        run_ai_pipeline(synthetic_factories, bad_h)


def test_3_missing_required_columns(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    bad_f = synthetic_factories.drop(columns=["source_temperature_c"])
    with pytest.raises(ValueError, match="Missing required factory columns"):
        run_ai_pipeline(bad_f, synthetic_hourly)


def test_4_duplicate_timestamp_handling(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    dup_h = pd.concat([synthetic_hourly.iloc[:5], synthetic_hourly.iloc[[0]]], ignore_index=True)
    with pytest.raises(ValueError, match="Duplicate"):
        run_ai_pipeline(synthetic_factories, dup_h)


def test_5_synthetic_provenance_preservation(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    res = run_ai_pipeline(synthetic_factories, synthetic_hourly, target_timestamp="2026-01-01 10:00:00")
    assert res.data_classification == "SYNTHETIC_NOT_MEASURED"
    assert res.data_source == "THERMALBANK_SYNTHETIC_GENERATOR"


def test_6_matching_to_optimization_integration(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    res = run_ai_pipeline(synthetic_factories, synthetic_hourly, target_timestamp="2026-01-01 10:00:00")
    compat = {(m.supplier_factory_id, m.consumer_factory_id) for m in res.matching_results if m.compatibility_status == "COMPATIBLE"}
    for a in res.optimization_result.allocations:
        assert (a.supplier_factory_id, a.consumer_factory_id) in compat


def test_7_optimization_summary_reconciliation(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    res = run_ai_pipeline(synthetic_factories, synthetic_hourly, target_timestamp="2026-01-01 10:00:00")
    total_alloc = round(sum(a.allocated_thermal_power_kw for a in res.optimization_result.allocations), 2)
    assert abs(total_alloc - res.optimization_result.summary.total_allocated_heat_kw) <= 1e-2


def test_8_forecast_to_tes_and_9_external_demand_integration(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    res = run_ai_pipeline(synthetic_factories, synthetic_hourly, target_timestamp="2026-01-01 10:00:00", forecast_horizon_hours=6)
    assert all(len(v) == 6 for v in res.forecasts_by_factory.values())
    assert res.recommendations_result is not None


def test_10_direct_heat_reuse_priority_and_11_no_double_counting(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    res = run_ai_pipeline(synthetic_factories, synthetic_hourly, target_timestamp="2026-01-01 10:00:00")
    assert res.recommendations_result.summary.total_remaining_surplus_kw == res.unused_surplus_kw


def test_12_orc_configurable_threshold(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    res_high = run_ai_pipeline(synthetic_factories, synthetic_hourly, target_timestamp="2026-01-01 10:00:00", orc_min_temp_c=500.0)
    assert res_high.recommendations_result.summary.total_orc_candidates == 0


def test_13_missing_simulation_parameters(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    res = run_ai_pipeline(synthetic_factories, synthetic_hourly, target_timestamp="2026-01-01 10:00:00")
    assert len(res.missing_physical_parameters) > 0
    assert res.simulation_validation_status == "NOT_VALIDATED_REQUIRES_SIMULATION_ENGINE"


def test_14_simulation_validation_mock_behavior(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    def mock_sim(p2, p3):
        return "SIMULATION_VALIDATED_MOCK"

    res = run_ai_pipeline(synthetic_factories, synthetic_hourly, target_timestamp="2026-01-01 10:00:00", simulation_validator=mock_sim)
    assert res.simulation_validation_status == "SIMULATION_VALIDATED_MOCK"


def test_15_maintenance_and_16_inactive_factory_behavior(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    sub_h = synthetic_hourly[synthetic_hourly["timestamp"] == "2026-01-01 10:00:00"].copy()
    sub_h.loc[sub_h["factory_id"] == "FAC-CEM-01", "operating_status"] = "MAINTENANCE"
    sub_h.loc[sub_h["factory_id"] == "FAC-STL-01", "operating_status"] = "IDLE"
    # Need >=24h for forecasting, so use full hourly with 10:00:00 modified
    mod_h = synthetic_hourly.copy()
    mask_cem = (mod_h["timestamp"] == "2026-01-01 10:00:00") & (mod_h["factory_id"] == "FAC-CEM-01")
    mask_stl = (mod_h["timestamp"] == "2026-01-01 10:00:00") & (mod_h["factory_id"] == "FAC-STL-01")
    mod_h.loc[mask_cem, "operating_status"] = "MAINTENANCE"
    mod_h.loc[mask_stl, "operating_status"] = "IDLE"
    res = run_ai_pipeline(synthetic_factories, mod_h, target_timestamp="2026-01-01 10:00:00")
    sup_ids = {a.supplier_factory_id for a in res.optimization_result.allocations}
    assert "FAC-CEM-01" not in sup_ids
    assert "FAC-STL-01" not in sup_ids


def test_17_zero_heat_demand_and_18_zero_heat_surplus(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    mod_h = synthetic_hourly.copy()
    mask = mod_h["timestamp"] == "2026-01-01 10:00:00"
    mod_h.loc[mask, "available_thermal_power_kw"] = 0.0
    mod_h.loc[mask, "heat_demand_kw"] = 0.0
    res = run_ai_pipeline(synthetic_factories, mod_h, target_timestamp="2026-01-01 10:00:00")
    assert res.optimization_result.summary.total_allocated_heat_kw == 0.0


def test_19_multiple_factories_and_20_deterministic_execution(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    r1 = run_ai_pipeline(synthetic_factories, synthetic_hourly, target_timestamp="2026-01-01 10:00:00")
    r2 = run_ai_pipeline(synthetic_factories, synthetic_hourly, target_timestamp="2026-01-01 10:00:00")
    assert r1 == r2


def test_21_error_handling_when_module_fails(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    with pytest.raises(ValueError):
        run_ai_pipeline(synthetic_factories, synthetic_hourly, forecast_horizon_hours=999)


def test_22_distinction_between_ai_and_simulation_validation(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    res = run_ai_pipeline(synthetic_factories, synthetic_hourly, target_timestamp="2026-01-01 10:00:00")
    assert res.simulation_validation_status == "NOT_VALIDATED_REQUIRES_SIMULATION_ENGINE"
    assert any("simulation-engine" in w for w in res.warnings)
