"""Automated tests for AI Engine Phase 3: TES and ORC Intelligence."""

from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd
import pytest

AI_ENGINE_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = AI_ENGINE_DIR.parent
if str(AI_ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(AI_ENGINE_DIR))

from matching.phase1_matcher import screen_factory_heat_matches  # noqa: E402
from optimization.phase2_optimizer import optimize_hourly_heat_allocation  # noqa: E402
from recommendations.phase3_advisor import evaluate_tes_and_orc_opportunities  # noqa: E402

DATA_DIR = REPO_ROOT / "thermalbank_synthetic_data" / "data"

FULL_TES_PHYSICS = {
    "storage_efficiency": 0.90,
    "max_charge_kw": 2000.0,
    "max_discharge_kw": 2000.0,
    "standby_loss_pct_per_hr": 0.5,
}

FULL_ORC_PHYSICS = {
    "orc_efficiency": 0.14,
    "working_fluid": "R245fa",
    "condenser_temp_c": 35.0,
}


@pytest.fixture(scope="module")
def synthetic_factories() -> pd.DataFrame:
    return pd.read_csv(DATA_DIR / "factory_scenarios.csv")


@pytest.fixture(scope="module")
def synthetic_hourly() -> pd.DataFrame:
    return pd.read_csv(DATA_DIR / "hourly_industrial_data.csv")


def _two_ts_hourly(base_df: pd.DataFrame, fid: str, surplus_t1: float, deficit_t2: float) -> pd.DataFrame:
    rows = [
        {
            "timestamp": "2026-01-01 10:00:00",
            "factory_id": fid,
            "source_temperature_c": 340.0,
            "available_thermal_power_kw": 500.0 + surplus_t1,
            "heat_demand_kw": 500.0,
            "required_temperature_c": 180.0,
            "operating_status": "OPERATING",
            "maintenance_status": "NORMAL",
            "data_classification": "SYNTHETIC_NOT_MEASURED",
        },
        {
            "timestamp": "2026-01-01 11:00:00",
            "factory_id": fid,
            "source_temperature_c": 200.0,
            "available_thermal_power_kw": 100.0,
            "heat_demand_kw": 100.0 + deficit_t2,
            "required_temperature_c": 180.0,
            "operating_status": "OPERATING",
            "maintenance_status": "NORMAL",
            "data_classification": "SYNTHETIC_NOT_MEASURED",
        },
    ]
    return pd.DataFrame(rows)


def test_1_excess_heat_and_available_storage(synthetic_factories: pd.DataFrame) -> None:
    sub_f = synthetic_factories[synthetic_factories["factory_id"] == "FAC-CEM-01"]
    sub_h = _two_ts_hourly(synthetic_factories, "FAC-CEM-01", surplus_t1=1000.0, deficit_t2=400.0)
    res = evaluate_tes_and_orc_opportunities(sub_f, sub_h, storage_physics=FULL_TES_PHYSICS, timestamp="2026-01-01 10:00:00")
    tes = [r for r in res.recommendations if r.recommendation_type == "TES"][0]
    assert tes.recommendation_status == "TES_RECOMMENDED"


def test_2_factory_without_excess_heat(synthetic_factories: pd.DataFrame) -> None:
    sub_f = synthetic_factories[synthetic_factories["factory_id"] == "FAC-TEX-01"]
    sub_h = _two_ts_hourly(synthetic_factories, "FAC-TEX-01", surplus_t1=0.0, deficit_t2=400.0)
    res = evaluate_tes_and_orc_opportunities(sub_f, sub_h, timestamp="2026-01-01 10:00:00")
    tes = [r for r in res.recommendations if r.recommendation_type == "TES"][0]
    assert tes.recommendation_status == "TES_NOT_SUITABLE"


def test_3_storage_capacity_exceeded(synthetic_factories: pd.DataFrame) -> None:
    sub_f = synthetic_factories[synthetic_factories["factory_id"] == "FAC-CEM-01"].copy()
    sub_f["storage_capacity_kwh_th"] = 300.0
    sub_h = _two_ts_hourly(synthetic_factories, "FAC-CEM-01", surplus_t1=1000.0, deficit_t2=400.0)
    res = evaluate_tes_and_orc_opportunities(sub_f, sub_h, storage_physics=FULL_TES_PHYSICS, timestamp="2026-01-01 10:00:00")
    orc = [r for r in res.recommendations if r.recommendation_type == "ORC"][0]
    # 1000 - 300 earmarked for TES = 700 kW remaining for ORC
    assert orc.available_surplus_kw == 700.0


def test_4_incompatible_storage_temperature(synthetic_factories: pd.DataFrame) -> None:
    sub_f = synthetic_factories[synthetic_factories["factory_id"] == "FAC-CEM-01"]
    sub_h = _two_ts_hourly(synthetic_factories, "FAC-CEM-01", surplus_t1=1000.0, deficit_t2=400.0)
    sub_h.loc[0, "source_temperature_c"] = 150.0
    sub_h.loc[0, "required_temperature_c"] = 180.0
    res = evaluate_tes_and_orc_opportunities(sub_f, sub_h, timestamp="2026-01-01 10:00:00")
    tes = [r for r in res.recommendations if r.recommendation_type == "TES"][0]
    assert tes.recommendation_status == "TES_NOT_SUITABLE"


def test_5_surplus_one_period_demand_another(synthetic_factories: pd.DataFrame) -> None:
    sub_f = synthetic_factories[synthetic_factories["factory_id"] == "FAC-CEM-01"]
    sub_h = _two_ts_hourly(synthetic_factories, "FAC-CEM-01", surplus_t1=800.0, deficit_t2=500.0)
    res = evaluate_tes_and_orc_opportunities(sub_f, sub_h, timestamp="2026-01-01 10:00:00")
    tes = [r for r in res.recommendations if r.recommendation_type == "TES"][0]
    assert tes.recommendation_status == "TES_REQUIRES_SIMULATION"


def test_6_no_future_demand(synthetic_factories: pd.DataFrame) -> None:
    sub_f = synthetic_factories[synthetic_factories["factory_id"] == "FAC-CEM-01"]
    sub_h = _two_ts_hourly(synthetic_factories, "FAC-CEM-01", surplus_t1=800.0, deficit_t2=0.0)
    res = evaluate_tes_and_orc_opportunities(sub_f, sub_h, timestamp="2026-01-01 10:00:00")
    tes = [r for r in res.recommendations if r.recommendation_type == "TES"][0]
    assert tes.recommendation_status == "TES_NOT_SUITABLE"


def test_7_missing_storage_capacity(synthetic_factories: pd.DataFrame) -> None:
    sub_f = synthetic_factories[synthetic_factories["factory_id"] == "FAC-CEM-01"].copy()
    sub_f["storage_available"] = False
    sub_f["storage_capacity_kwh_th"] = 0.0
    sub_h = _two_ts_hourly(synthetic_factories, "FAC-CEM-01", surplus_t1=800.0, deficit_t2=500.0)
    res = evaluate_tes_and_orc_opportunities(sub_f, sub_h, timestamp="2026-01-01 10:00:00")
    tes = [r for r in res.recommendations if r.recommendation_type == "TES"][0]
    assert tes.recommendation_status == "TES_NOT_SUITABLE"


def test_8_orc_candidate_with_documented_params(synthetic_factories: pd.DataFrame) -> None:
    sub_f = synthetic_factories[synthetic_factories["factory_id"] == "FAC-STL-01"]
    sub_h = _two_ts_hourly(synthetic_factories, "FAC-STL-01", surplus_t1=1500.0, deficit_t2=0.0)
    res = evaluate_tes_and_orc_opportunities(sub_f, sub_h, orc_physics=FULL_ORC_PHYSICS, timestamp="2026-01-01 10:00:00")
    orc = [r for r in res.recommendations if r.recommendation_type == "ORC"][0]
    assert orc.recommendation_status == "ORC_CANDIDATE"


def test_9_orc_candidate_missing_physical_params(synthetic_factories: pd.DataFrame) -> None:
    sub_f = synthetic_factories[synthetic_factories["factory_id"] == "FAC-STL-01"]
    sub_h = _two_ts_hourly(synthetic_factories, "FAC-STL-01", surplus_t1=1500.0, deficit_t2=0.0)
    res = evaluate_tes_and_orc_opportunities(sub_f, sub_h, timestamp="2026-01-01 10:00:00")
    orc = [r for r in res.recommendations if r.recommendation_type == "ORC"][0]
    assert orc.recommendation_status == "ORC_REQUIRES_SIMULATION"
    assert orc.simulation_validation_required is True
    assert "orc_efficiency" in orc.missing_parameters


def test_10_insufficient_source_temperature_for_orc(synthetic_factories: pd.DataFrame) -> None:
    sub_f = synthetic_factories[synthetic_factories["factory_id"] == "FAC-STL-01"]
    sub_h = _two_ts_hourly(synthetic_factories, "FAC-STL-01", surplus_t1=1500.0, deficit_t2=0.0)
    sub_h.loc[0, "source_temperature_c"] = 110.0
    res = evaluate_tes_and_orc_opportunities(sub_f, sub_h, timestamp="2026-01-01 10:00:00")
    orc = [r for r in res.recommendations if r.recommendation_type == "ORC"][0]
    assert orc.recommendation_status == "ORC_NOT_SUITABLE"


def test_11_direct_heat_reuse_takes_priority(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    ts = "2026-01-01 10:00:00"
    p2 = optimize_hourly_heat_allocation(synthetic_factories, synthetic_hourly, timestamps=[ts])
    res = evaluate_tes_and_orc_opportunities(synthetic_factories, synthetic_hourly, phase2_result=p2, timestamp=ts)
    assert res.summary.total_remaining_surplus_kw < 5764.78


def test_12_no_double_counting_between_reuse_tes_orc(synthetic_factories: pd.DataFrame) -> None:
    sub_f = synthetic_factories[synthetic_factories["factory_id"] == "FAC-CEM-01"].copy()
    sub_f["storage_capacity_kwh_th"] = 400.0
    sub_h = _two_ts_hourly(synthetic_factories, "FAC-CEM-01", surplus_t1=1000.0, deficit_t2=300.0)
    res = evaluate_tes_and_orc_opportunities(sub_f, sub_h, timestamp="2026-01-01 10:00:00")
    tes = [r for r in res.recommendations if r.recommendation_type == "TES"][0]
    orc = [r for r in res.recommendations if r.recommendation_type == "ORC"][0]
    assert tes.available_surplus_kw == 1000.0
    assert orc.available_surplus_kw == 600.0


def test_13_maintenance_periods(synthetic_factories: pd.DataFrame) -> None:
    sub_f = synthetic_factories[synthetic_factories["factory_id"] == "FAC-CEM-01"]
    sub_h = _two_ts_hourly(synthetic_factories, "FAC-CEM-01", surplus_t1=1000.0, deficit_t2=300.0)
    sub_h.loc[0, "operating_status"] = "MAINTENANCE"
    sub_h.loc[0, "maintenance_status"] = "SCHEDULED_MAINTENANCE"
    res = evaluate_tes_and_orc_opportunities(sub_f, sub_h, timestamp="2026-01-01 10:00:00")
    assert all(r.recommendation_status in ("TES_NOT_SUITABLE", "ORC_NOT_SUITABLE") for r in res.recommendations)


def test_14_missing_hourly_data_raises(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    corrupted = synthetic_hourly.iloc[:5].copy()
    corrupted.loc[corrupted.index[0], "available_thermal_power_kw"] = None
    with pytest.raises(ValueError, match="Missing"):
        evaluate_tes_and_orc_opportunities(synthetic_factories, corrupted)


def test_15_deterministic_recommendations(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    ts = "2026-01-01 10:00:00"
    r1 = evaluate_tes_and_orc_opportunities(synthetic_factories, synthetic_hourly, timestamp=ts)
    r2 = evaluate_tes_and_orc_opportunities(synthetic_factories, synthetic_hourly, timestamp=ts)
    assert r1 == r2


def test_16_invalid_negative_values_raises(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    corrupted = synthetic_hourly.iloc[:5].copy()
    corrupted.loc[corrupted.index[0], "source_temperature_c"] = -5.0
    with pytest.raises(ValueError, match="Negative"):
        evaluate_tes_and_orc_opportunities(synthetic_factories, corrupted)


def test_17_integration_with_phase1_and_18_phase2(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    ts = "2026-01-01 10:00:00"
    p1 = screen_factory_heat_matches(synthetic_factories, synthetic_hourly)
    p2 = optimize_hourly_heat_allocation(synthetic_factories, synthetic_hourly, phase1_matches=p1, timestamps=[ts])
    p3 = evaluate_tes_and_orc_opportunities(synthetic_factories, synthetic_hourly, phase2_result=p2, timestamp=ts)
    assert p3.summary.total_orc_candidates >= 1
    assert all(r.data_classification == "SYNTHETIC_NOT_MEASURED" for r in p3.recommendations)


def test_audit_tes_considers_future_external_demand(synthetic_factories: pd.DataFrame) -> None:
    sub_f = synthetic_factories[synthetic_factories["factory_id"].isin(["FAC-CEM-01", "FAC-TEX-01"])]
    h_cem = _two_ts_hourly(synthetic_factories, "FAC-CEM-01", surplus_t1=800.0, deficit_t2=0.0)
    h_tex = _two_ts_hourly(synthetic_factories, "FAC-TEX-01", surplus_t1=0.0, deficit_t2=500.0)
    sub_h = pd.concat([h_cem, h_tex], ignore_index=True)
    res = evaluate_tes_and_orc_opportunities(
        sub_f,
        sub_h,
        timestamp="2026-01-01 10:00:00",
        compatible_consumers_by_supplier={"FAC-CEM-01": ["FAC-TEX-01"]},
    )
    tes_cem = [r for r in res.recommendations if r.factory_id == "FAC-CEM-01" and r.recommendation_type == "TES"][0]
    assert tes_cem.recommendation_status == "TES_REQUIRES_SIMULATION"
