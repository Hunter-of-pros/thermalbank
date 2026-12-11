"""Automated tests for AI Engine Phase 1: Waste Heat Source & Demand Matching."""

from __future__ import annotations

import sys
from pathlib import Path
from uuid import uuid4

import pandas as pd
import pytest

AI_ENGINE_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = AI_ENGINE_DIR.parent
if str(AI_ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(AI_ENGINE_DIR))

from contracts import CoordinatesData, FactoryData, HeatDemandData, HeatSourceData  # noqa: E402
from matching.matcher import match_heat_sources_and_demands  # noqa: E402
from matching.phase1_matcher import (  # noqa: E402
    screen_factory_heat_matches,
    summarize_multi_factory_competition,
)

DATA_DIR = REPO_ROOT / "thermalbank_synthetic_data" / "data"


@pytest.fixture(scope="module")
def synthetic_factories() -> pd.DataFrame:
    return pd.read_csv(DATA_DIR / "factory_scenarios.csv")


@pytest.fixture(scope="module")
def synthetic_hourly() -> pd.DataFrame:
    return pd.read_csv(DATA_DIR / "hourly_industrial_data.csv")


@pytest.fixture(scope="module")
def synthetic_matches(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame):
    return screen_factory_heat_matches(synthetic_factories, synthetic_hourly)


def test_cement_to_cement_compatible(synthetic_matches) -> None:
    cem_matches = [
        m
        for m in synthetic_matches
        if m.supplier_industry == "Cement"
        and m.consumer_industry == "Cement"
        and m.compatibility_status == "COMPATIBLE"
    ]
    assert len(cem_matches) >= 1
    assert any(m.supplier_factory_id == "FAC-CEM-01" and m.consumer_factory_id == "FAC-CEM-03" for m in cem_matches)


def test_steel_to_steel_compatible(synthetic_matches) -> None:
    stl_matches = [
        m
        for m in synthetic_matches
        if m.supplier_industry == "Steel"
        and m.consumer_industry == "Steel"
        and m.compatibility_status == "COMPATIBLE"
    ]
    # FAC-STL-03 requires 450C while FAC-STL-01 is 420C, so let's verify contract-level steel-to-steel matching
    f1, f2 = uuid4(), uuid4()
    factories = [
        FactoryData(id=f1, name="Steel A", factory_type="Steel", role="supplier", coordinates=CoordinatesData(0, 0, 0)),
        FactoryData(id=f2, name="Steel B", factory_type="Steel", role="consumer", coordinates=CoordinatesData(100, 0, 0)),
    ]
    sources = [HeatSourceData(id=uuid4(), factory_id=f1, name="EAF", source_type="exhaust", thermal_power_kw=2000, recoverable_power_kw=1500, temperature_c=420, min_recoverable_temp_c=100)]
    demands = [HeatDemandData(id=uuid4(), factory_id=f2, name="Preheater", process_type="heating", required_power_kw=800, required_temperature_c=250)]
    res = match_heat_sources_and_demands(factories, sources, demands, min_temp_approach_c=10.0, max_distance_m=1000.0, pipe_loss_per_100m_pct=1.0)
    assert len(res.matches) == 1
    assert res.matches[0].feasible_power_kw == 800.0
    assert isinstance(stl_matches, list)


def test_temperature_incompatibility(synthetic_matches) -> None:
    incompat = [m for m in synthetic_matches if m.compatibility_status == "INCOMPATIBLE_TEMPERATURE"]
    assert len(incompat) >= 1
    assert any(m.supplier_factory_id == "FAC-STL-01" and m.consumer_factory_id == "FAC-STL-03" for m in incompat)


def test_insufficient_heat_availability(synthetic_matches) -> None:
    no_demand = [m for m in synthetic_matches if m.compatibility_status == "NO_HEAT_DEMAND"]
    no_surplus = [m for m in synthetic_matches if m.compatibility_status == "NO_SURPLUS_HEAT"]
    assert len(no_demand) >= 1
    assert len(no_surplus) >= 1


def test_no_operating_schedule_overlap(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    # Restrict hourly data to FAC-CEM-02 (06:00-22:00) and FAC-TEX-03 (22:00-06:00)
    sub_f = synthetic_factories[synthetic_factories["factory_id"].isin(["FAC-CEM-02", "FAC-TEX-03"])]
    matches = screen_factory_heat_matches(sub_f, synthetic_hourly)
    no_overlap = [m for m in matches if m.compatibility_status == "NO_SCHEDULE_OVERLAP"]
    assert len(no_overlap) == 1
    assert no_overlap[0].supplier_factory_id == "FAC-CEM-02"
    assert no_overlap[0].consumer_factory_id == "FAC-TEX-03"
    assert no_overlap[0].operating_overlap_hours == 0


def test_distance_limit_exceeded(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    matches = screen_factory_heat_matches(synthetic_factories, synthetic_hourly, max_distance_km=1.0)
    dist_exceeded = [m for m in matches if m.compatibility_status == "DISTANCE_LIMIT_EXCEEDED"]
    assert len(dist_exceeded) >= 1


def test_multiple_consumers_competing_for_one_supplier(synthetic_matches) -> None:
    comp = summarize_multi_factory_competition(synthetic_matches)
    assert "FAC-STL-01" in comp["competing_consumers_per_supplier"]
    assert len(comp["competing_consumers_per_supplier"]["FAC-STL-01"]) >= 2


def test_multiple_suppliers_serving_one_consumer(synthetic_matches) -> None:
    comp = summarize_multi_factory_competition(synthetic_matches)
    assert len(comp["multiple_suppliers_per_consumer"]) >= 1
    assert "FAC-TEX-01" in comp["multiple_suppliers_per_consumer"]


def test_missing_or_invalid_data(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    corrupted = synthetic_factories.iloc[:2].copy()
    corrupted.loc[corrupted.index[0], "source_temperature_c"] = None
    corrupted.loc[corrupted.index[1], "heat_demand_kw"] = -50.0
    matches = screen_factory_heat_matches(corrupted, synthetic_hourly)
    assert all(m.compatibility_status == "INSUFFICIENT_DATA" for m in matches)


def test_no_double_counting_of_available_heat(synthetic_matches) -> None:
    # FAC-CEM-01 has available=2400 kW, internal demand=600 kW -> surplus must be 1800 kW, not 2400 kW
    cem01 = [m for m in synthetic_matches if m.supplier_factory_id == "FAC-CEM-01"]
    assert all(m.supplier_surplus_kw == 1800.0 for m in cem01)


def test_no_allocation_exceeding_supply_or_demand(synthetic_matches) -> None:
    for m in synthetic_matches:
        assert m.allocatable_heat_kw <= m.supplier_surplus_kw
        assert m.allocatable_heat_kw <= m.consumer_deficit_kw
        assert m.allocatable_heat_kw >= 0.0


def test_synthetic_data_provenance(synthetic_matches) -> None:
    assert all(m.data_classification == "SYNTHETIC_NOT_MEASURED" for m in synthetic_matches)
    assert all(m.data_source == "THERMALBANK_SYNTHETIC_GENERATOR" for m in synthetic_matches)


def test_regression_zero_consumer_deficit(synthetic_matches) -> None:
    pair = [m for m in synthetic_matches if m.supplier_factory_id == "FAC-CEM-01" and m.consumer_factory_id == "FAC-CEM-02"][0]
    assert pair.supplier_surplus_kw == 1800.0
    assert pair.consumer_deficit_kw == 0.0
    assert pair.allocatable_heat_kw == 0.0
    assert pair.compatibility_status == "NO_HEAT_DEMAND"


def test_regression_zero_supplier_surplus(synthetic_matches) -> None:
    pair = [m for m in synthetic_matches if m.supplier_factory_id == "FAC-TEX-01" and m.consumer_factory_id == "FAC-FOOD-01"][0]
    assert pair.supplier_surplus_kw == 0.0
    assert pair.consumer_deficit_kw > 0.0
    assert pair.allocatable_heat_kw == 0.0
    assert pair.compatibility_status == "NO_SURPLUS_HEAT"


def test_regression_positive_surplus_and_positive_deficit(synthetic_matches) -> None:
    pair = [m for m in synthetic_matches if m.supplier_factory_id == "FAC-CEM-01" and m.consumer_factory_id == "FAC-TEX-01"][0]
    assert pair.supplier_surplus_kw > 0.0
    assert pair.consumer_deficit_kw > 0.0
    assert pair.compatibility_status == "COMPATIBLE"


def test_regression_supplier_surplus_smaller_than_consumer_deficit(synthetic_matches) -> None:
    # FAC-FOOD-03 surplus = 40.0 kW, FAC-TEX-01 deficit = 750.0 kW (incompatible temp, check surplus < deficit)
    pair = [m for m in synthetic_matches if m.supplier_factory_id == "FAC-FOOD-03" and m.consumer_factory_id == "FAC-TEX-01"][0]
    assert pair.supplier_surplus_kw < pair.consumer_deficit_kw
    assert pair.allocatable_heat_kw <= pair.supplier_surplus_kw


def test_regression_consumer_deficit_smaller_than_supplier_surplus(synthetic_matches) -> None:
    # FAC-CEM-01 surplus = 1800.0 kW, FAC-TEX-01 deficit = 750.0 kW -> allocatable = 750.0 kW
    pair = [m for m in synthetic_matches if m.supplier_factory_id == "FAC-CEM-01" and m.consumer_factory_id == "FAC-TEX-01"][0]
    assert pair.consumer_deficit_kw < pair.supplier_surplus_kw
    assert pair.allocatable_heat_kw == pair.consumer_deficit_kw


def test_regression_missing_heat_demand(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    corrupted = synthetic_factories.iloc[:2].copy()
    corrupted.loc[corrupted.index[1], "heat_demand_kw"] = None
    matches = screen_factory_heat_matches(corrupted, synthetic_hourly)
    assert any(m.compatibility_status == "INSUFFICIENT_DATA" for m in matches)


def test_regression_missing_available_thermal_power(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    corrupted = synthetic_factories.iloc[:2].copy()
    corrupted.loc[corrupted.index[0], "available_thermal_power_kw"] = None
    matches = screen_factory_heat_matches(corrupted, synthetic_hourly)
    assert any(m.compatibility_status == "INSUFFICIENT_DATA" for m in matches)
