"""Unit tests for ThermalBank AI/ML & Optimization Engine (Member 3)."""

from __future__ import annotations

import sys
from pathlib import Path
from uuid import uuid4

import pytest

AI_ENGINE_ROOT = Path(__file__).resolve().parents[1]
if str(AI_ENGINE_ROOT) not in sys.path:
    sys.path.insert(0, str(AI_ENGINE_ROOT))

from contracts import CoordinatesData, FactoryData, HeatDemandData, HeatSourceData
from forecasting.forecaster import forecast_heat_demand
from matching.matcher import match_heat_sources_and_demands
from optimization.optimizer import optimize_heat_allocation
from recommendations.advisor import generate_recommendations


def _sample_park():
    f1 = FactoryData(
        id=uuid4(),
        name="Steel Mill",
        factory_type="steel",
        role="producer",
        coordinates=CoordinatesData(x_m=0.0, y_m=0.0, z_m=0.0),
    )
    f2 = FactoryData(
        id=uuid4(),
        name="Food Plant",
        factory_type="food_processing",
        role="consumer",
        coordinates=CoordinatesData(x_m=300.0, y_m=400.0, z_m=0.0),
    )
    s1 = HeatSourceData(
        id=uuid4(),
        factory_id=f1.id,
        name="Furnace Exhaust",
        source_type="exhaust_gas",
        thermal_power_kw=1000.0,
        recoverable_power_kw=800.0,
        temperature_c=220.0,
        min_recoverable_temp_c=80.0,
        availability_factor=0.9,
    )
    d1 = HeatDemandData(
        id=uuid4(),
        factory_id=f1.id,
        name="Preheating",
        process_type="preheating",
        required_power_kw=300.0,
        required_temperature_c=100.0,
        priority=5,
    )
    d2 = HeatDemandData(
        id=uuid4(),
        factory_id=f2.id,
        name="Pasteurization",
        process_type="pasteurization",
        required_power_kw=400.0,
        required_temperature_c=90.0,
        priority=4,
    )
    d_too_hot = HeatDemandData(
        id=uuid4(),
        factory_id=f2.id,
        name="High-Temp Kiln",
        process_type="kiln",
        required_power_kw=200.0,
        required_temperature_c=250.0,
        priority=3,
    )
    return [f1, f2], [s1], [d1, d2, d_too_hot]


def test_matching_respects_pinch_and_distance():
    factories, sources, demands = _sample_park()
    result = match_heat_sources_and_demands(
        factories=factories,
        heat_sources=sources,
        heat_demands=demands,
        min_temp_approach_c=10.0,
        max_distance_m=1000.0,
        pipe_loss_per_100m_pct=1.5,
    )
    # d_too_hot (250C) must be excluded because 220 - 10 < 250
    matched_demand_ids = {m.demand_id for m in result.matches}
    assert demands[0].id in matched_demand_ids
    assert demands[1].id in matched_demand_ids
    assert demands[2].id not in matched_demand_ids
    # Internal reuse (d1) should score higher than external transfer (d2)
    assert result.matches[0].demand_id == demands[0].id
    assert result.matches[0].distance_m == 0.0
    assert result.matches[1].distance_m == pytest.approx(500.0, rel=1e-3)


def test_optimization_no_dual_allocation():
    factories, sources, demands = _sample_park()
    storage_cfg = {"capacity_kwh": 2000.0, "max_charge_rate_kw": 200.0, "initial_soc": 0.4, "max_soc": 0.95}
    orc_cfg = {"min_source_temp_c": 90.0, "max_thermal_input_kw": 300.0, "nominal_efficiency": 0.14}
    settings = {"duration_hours": 24.0, "min_temp_approach_c": 10.0, "max_distance_m": 1000.0}

    res = optimize_heat_allocation(
        factories=factories,
        heat_sources=sources,
        heat_demands=demands,
        storage_config=storage_cfg,
        orc_config=orc_cfg,
        settings=settings,
        objective="maximize_savings",
    )
    assert res.solver_status in ("optimal", "feasible", "fallback_heuristic")
    assert len(res.allocations) >= 2
    total_allocated_from_s1 = sum(a.allocated_power_kw for a in res.allocations if a.source_id == sources[0].id)
    max_avail = sources[0].recoverable_power_kw * sources[0].availability_factor
    assert total_allocated_from_s1 <= max_avail + 1e-6


def test_forecasting_bounds_and_horizon():
    factories, _, demands = _sample_park()
    res = forecast_heat_demand(factory=factories[1], demands=demands, horizon_hours=24)
    assert len(res.points) == 24
    for p in res.points:
        assert 0.0 <= p.lower_bound_kw <= p.predicted_demand_kw <= p.upper_bound_kw

    hist = [{"hour": h % 24, "demand_kw": 350.0 + 30.0 * (h % 3)} for h in range(12)]
    res_ml = forecast_heat_demand(factory=factories[1], demands=demands, horizon_hours=12, historical_series=hist)
    assert res_ml.model_name == "sklearn_ridge_cyclical"
    assert len(res_ml.points) == 12
    for p in res_ml.points:
        assert 0.0 <= p.lower_bound_kw <= p.predicted_demand_kw <= p.upper_bound_kw

    with pytest.raises(ValueError):
        forecast_heat_demand(factory=factories[1], demands=demands, horizon_hours=200)


def test_recommendations_generation():
    factories, sources, demands = _sample_park()
    sim_res = {"energy_balance": {"total_rejected_heat_kwh": 500.0, "total_recoverable_heat_kwh": 1000.0}}
    recs = generate_recommendations(factories, sources, demands, simulation_result=sim_res)
    assert len(recs) >= 2
    categories = {r.category for r in recs}
    assert "efficiency_upgrade" in categories
    assert "orc_operation" in categories
