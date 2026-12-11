"""Automated tests for AI Engine Phase 2: Multi-Factory Heat Allocation Optimization."""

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

DATA_DIR = REPO_ROOT / "thermalbank_synthetic_data" / "data"


@pytest.fixture(scope="module")
def synthetic_factories() -> pd.DataFrame:
    return pd.read_csv(DATA_DIR / "factory_scenarios.csv")


@pytest.fixture(scope="module")
def synthetic_hourly() -> pd.DataFrame:
    return pd.read_csv(DATA_DIR / "hourly_industrial_data.csv")


def _make_hourly(rows: list[dict]) -> pd.DataFrame:
    return pd.DataFrame(rows)


def test_1_one_supplier_one_consumer(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    sub_f = synthetic_factories[synthetic_factories["factory_id"].isin(["FAC-CEM-01", "FAC-TEX-01"])]
    sub_h = synthetic_hourly[
        (synthetic_hourly["factory_id"].isin(["FAC-CEM-01", "FAC-TEX-01"]))
        & (synthetic_hourly["timestamp"] == "2026-01-01 10:00:00")
    ]
    res = optimize_hourly_heat_allocation(sub_f, sub_h)
    assert len(res.allocations) == 1
    assert res.allocations[0].allocated_thermal_power_kw > 0


def test_2_one_supplier_multiple_consumers(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    ids = ["FAC-STL-01", "FAC-TEX-01", "FAC-FOOD-01"]
    sub_f = synthetic_factories[synthetic_factories["factory_id"].isin(ids)]
    sub_h = synthetic_hourly[(synthetic_hourly["factory_id"].isin(ids)) & (synthetic_hourly["timestamp"] == "2026-01-01 10:00:00")]
    res = optimize_hourly_heat_allocation(sub_f, sub_h)
    assert len(res.allocations) == 2


def test_3_multiple_suppliers_one_consumer(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    ids = ["FAC-CEM-01", "FAC-STL-01", "FAC-TEX-01"]
    sub_f = synthetic_factories[synthetic_factories["factory_id"].isin(ids)]
    sub_h = synthetic_hourly[(synthetic_hourly["factory_id"].isin(ids)) & (synthetic_hourly["timestamp"] == "2026-01-01 10:00:00")]
    res = optimize_hourly_heat_allocation(sub_f, sub_h)
    total_recv = sum(a.allocated_thermal_power_kw for a in res.allocations)
    assert total_recv <= res.allocations[0].consumer_deficit_kw + 1e-4


def test_4_multiple_suppliers_multiple_consumers(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    sub_h = synthetic_hourly[synthetic_hourly["timestamp"] == "2026-01-01 10:00:00"]
    res = optimize_hourly_heat_allocation(synthetic_factories, sub_h)
    assert res.summary.active_connections_count >= 2
    assert res.summary.total_allocated_heat_kw > 0


def test_5_supplier_surplus_smaller_than_total_demand(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    ids = ["FAC-CEM-02", "FAC-TEX-01", "FAC-FOOD-01"]
    sub_f = synthetic_factories[synthetic_factories["factory_id"].isin(ids)]
    sub_h = synthetic_hourly[(synthetic_hourly["factory_id"].isin(ids)) & (synthetic_hourly["timestamp"] == "2026-01-01 10:00:00")].copy()
    sub_h.loc[sub_h["factory_id"] == "FAC-CEM-02", "available_thermal_power_kw"] = 600.0
    sub_h.loc[sub_h["factory_id"] == "FAC-CEM-02", "heat_demand_kw"] = 200.0  # surplus = 400
    res = optimize_hourly_heat_allocation(sub_f, sub_h)
    assert res.summary.total_allocated_heat_kw <= 400.0 + 1e-4
    assert res.summary.total_unmet_demand_kw > 0


def test_6_supplier_surplus_greater_than_total_demand(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    ids = ["FAC-STL-01", "FAC-FOOD-02"]
    sub_f = synthetic_factories[synthetic_factories["factory_id"].isin(ids)]
    sub_h = synthetic_hourly[(synthetic_hourly["factory_id"].isin(ids)) & (synthetic_hourly["timestamp"] == "2026-01-01 10:00:00")]
    res = optimize_hourly_heat_allocation(sub_f, sub_h)
    assert res.summary.total_unused_surplus_kw > 0
    assert res.summary.total_unmet_demand_kw == 0.0


def test_7_incompatible_temperature_connection(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    ids = ["FAC-FOOD-03", "FAC-STL-03"]
    sub_f = synthetic_factories[synthetic_factories["factory_id"].isin(ids)]
    sub_h = synthetic_hourly[(synthetic_hourly["factory_id"].isin(ids)) & (synthetic_hourly["timestamp"] == "2026-01-01 10:00:00")]
    res = optimize_hourly_heat_allocation(sub_f, sub_h)
    assert len(res.allocations) == 0


def test_8_no_operating_schedule_overlap(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    ids = ["FAC-CEM-02", "FAC-TEX-03"]
    sub_f = synthetic_factories[synthetic_factories["factory_id"].isin(ids)]
    sub_h = synthetic_hourly[synthetic_hourly["factory_id"].isin(ids)]
    res = optimize_hourly_heat_allocation(sub_f, sub_h)
    assert len(res.allocations) == 0


def test_9_supplier_maintenance(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    ids = ["FAC-CEM-01", "FAC-TEX-01"]
    sub_f = synthetic_factories[synthetic_factories["factory_id"].isin(ids)]
    sub_h = synthetic_hourly[(synthetic_hourly["factory_id"].isin(ids)) & (synthetic_hourly["timestamp"] == "2026-01-01 10:00:00")].copy()
    sub_h.loc[sub_h["factory_id"] == "FAC-CEM-01", "operating_status"] = "MAINTENANCE"
    sub_h.loc[sub_h["factory_id"] == "FAC-CEM-01", "maintenance_status"] = "SCHEDULED_MAINTENANCE"
    res = optimize_hourly_heat_allocation(sub_f, sub_h)
    assert len(res.allocations) == 0


def test_10_consumer_maintenance(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    ids = ["FAC-CEM-01", "FAC-TEX-01"]
    sub_f = synthetic_factories[synthetic_factories["factory_id"].isin(ids)]
    sub_h = synthetic_hourly[(synthetic_hourly["factory_id"].isin(ids)) & (synthetic_hourly["timestamp"] == "2026-01-01 10:00:00")].copy()
    sub_h.loc[sub_h["factory_id"] == "FAC-TEX-01", "operating_status"] = "MAINTENANCE"
    sub_h.loc[sub_h["factory_id"] == "FAC-TEX-01", "maintenance_status"] = "SCHEDULED_MAINTENANCE"
    res = optimize_hourly_heat_allocation(sub_f, sub_h)
    assert len(res.allocations) == 0


def test_11_multiple_hourly_timestamps(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    ts_list = ["2026-01-01 10:00:00", "2026-01-01 11:00:00", "2026-01-01 12:00:00"]
    res = optimize_hourly_heat_allocation(synthetic_factories, synthetic_hourly, timestamps=ts_list)
    seen_ts = {a.timestamp for a in res.allocations}
    assert seen_ts == set(ts_list)


def test_12_missing_mandatory_input_data(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    corrupted = synthetic_hourly.iloc[:5].copy()
    corrupted.loc[corrupted.index[0], "heat_demand_kw"] = None
    with pytest.raises(ValueError, match="Missing"):
        optimize_hourly_heat_allocation(synthetic_factories, corrupted)


def test_13_zero_surplus(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    ids = ["FAC-CEM-01", "FAC-TEX-01"]
    sub_f = synthetic_factories[synthetic_factories["factory_id"].isin(ids)]
    sub_h = synthetic_hourly[(synthetic_hourly["factory_id"].isin(ids)) & (synthetic_hourly["timestamp"] == "2026-01-01 10:00:00")].copy()
    sub_h.loc[sub_h["factory_id"] == "FAC-CEM-01", "available_thermal_power_kw"] = 500.0
    sub_h.loc[sub_h["factory_id"] == "FAC-CEM-01", "heat_demand_kw"] = 500.0
    res = optimize_hourly_heat_allocation(sub_f, sub_h)
    assert len(res.allocations) == 0


def test_14_zero_consumer_deficit(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    ids = ["FAC-CEM-01", "FAC-TEX-01"]
    sub_f = synthetic_factories[synthetic_factories["factory_id"].isin(ids)]
    sub_h = synthetic_hourly[(synthetic_hourly["factory_id"].isin(ids)) & (synthetic_hourly["timestamp"] == "2026-01-01 10:00:00")].copy()
    sub_h.loc[sub_h["factory_id"] == "FAC-TEX-01", "heat_demand_kw"] = 200.0
    sub_h.loc[sub_h["factory_id"] == "FAC-TEX-01", "available_thermal_power_kw"] = 300.0
    res = optimize_hourly_heat_allocation(sub_f, sub_h)
    assert len(res.allocations) == 0


def test_15_no_double_allocation(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    sub_h = synthetic_hourly[synthetic_hourly["timestamp"] == "2026-01-01 10:00:00"]
    res = optimize_hourly_heat_allocation(synthetic_factories, sub_h)
    by_sup: dict[str, float] = {}
    sup_cap: dict[str, float] = {}
    for a in res.allocations:
        by_sup[a.supplier_factory_id] = by_sup.get(a.supplier_factory_id, 0.0) + a.allocated_thermal_power_kw
        sup_cap[a.supplier_factory_id] = a.available_surplus_kw
    for s_id, used in by_sup.items():
        assert used <= sup_cap[s_id] + 1e-4


def test_16_no_allocation_above_supplier_surplus(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    sub_h = synthetic_hourly[synthetic_hourly["timestamp"] == "2026-01-01 10:00:00"]
    res = optimize_hourly_heat_allocation(synthetic_factories, sub_h)
    for a in res.allocations:
        assert a.allocated_thermal_power_kw <= a.available_surplus_kw + 1e-4


def test_17_no_allocation_above_consumer_demand(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    sub_h = synthetic_hourly[synthetic_hourly["timestamp"] == "2026-01-01 10:00:00"]
    res = optimize_hourly_heat_allocation(synthetic_factories, sub_h)
    by_con: dict[str, float] = {}
    con_cap: dict[str, float] = {}
    for a in res.allocations:
        by_con[a.consumer_factory_id] = by_con.get(a.consumer_factory_id, 0.0) + a.allocated_thermal_power_kw
        con_cap[a.consumer_factory_id] = a.consumer_deficit_kw
    for c_id, recv in by_con.items():
        assert recv <= con_cap[c_id] + 1e-4


def test_18_deterministic_repeated_execution(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    sub_h = synthetic_hourly[synthetic_hourly["timestamp"] == "2026-01-01 10:00:00"]
    r1 = optimize_hourly_heat_allocation(synthetic_factories, sub_h)
    r2 = optimize_hourly_heat_allocation(synthetic_factories, sub_h)
    assert r1.summary == r2.summary
    assert r1.allocations == r2.allocations


def test_19_invalid_negative_optimization_input(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    corrupted = synthetic_hourly.iloc[:5].copy()
    corrupted.loc[corrupted.index[0], "available_thermal_power_kw"] = -100.0
    with pytest.raises(ValueError, match="Negative"):
        optimize_hourly_heat_allocation(synthetic_factories, corrupted)


def test_20_integration_with_phase1_matching(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    p1 = screen_factory_heat_matches(synthetic_factories, synthetic_hourly)
    sub_h = synthetic_hourly[synthetic_hourly["timestamp"] == "2026-01-01 10:00:00"]
    res = optimize_hourly_heat_allocation(synthetic_factories, sub_h, phase1_matches=p1)
    compatible_set = {(m.supplier_factory_id, m.consumer_factory_id) for m in p1 if m.compatibility_status == "COMPATIBLE"}
    for a in res.allocations:
        assert (a.supplier_factory_id, a.consumer_factory_id) in compatible_set


def test_audit_summary_reconciles_with_allocations(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    sub_h = synthetic_hourly[synthetic_hourly["timestamp"] == "2026-01-01 10:00:00"]
    res = optimize_hourly_heat_allocation(synthetic_factories, sub_h)
    total_from_records = round(sum(a.allocated_thermal_power_kw for a in res.allocations), 2)
    assert abs(total_from_records - res.summary.total_allocated_heat_kw) <= 1e-2
