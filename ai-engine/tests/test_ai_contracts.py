"""Contract signature checks for ai-engine (Member 3)."""

import inspect
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from uuid import uuid4

from contracts import CoordinatesData, FactoryData, HeatDemandData, HeatSourceData
from forecasting import forecast_heat_demand
from matching import match_heat_sources_and_demands
from optimization import optimize_heat_allocation
from recommendations import generate_recommendations


def test_ai_engine_public_signatures() -> None:
    assert "min_temp_approach_c" in inspect.signature(match_heat_sources_and_demands).parameters
    assert "objective" in inspect.signature(optimize_heat_allocation).parameters
    assert "horizon_hours" in inspect.signature(forecast_heat_demand).parameters
    assert "simulation_result" in inspect.signature(generate_recommendations).parameters


def test_ai_matcher_and_optimizer_objectives_with_tempering() -> None:
    f1, f2 = uuid4(), uuid4()
    factories = [
        FactoryData(id=f1, name="Cement", factory_type="cement", role="producer", coordinates=CoordinatesData(-100, 0, -50)),
        FactoryData(id=f2, name="Textile", factory_type="textile", role="consumer", coordinates=CoordinatesData(50, 0, 50)),
    ]
    sources = [
        HeatSourceData(
            id=uuid4(), factory_id=f1, name="Kiln", source_type="kiln_exhaust",
            thermal_power_kw=2000.0, recoverable_power_kw=1500.0, temperature_c=340.0, min_recoverable_temp_c=120.0,
        )
    ]
    demands = [
        HeatDemandData(
            id=uuid4(), factory_id=f2, name="Dyeing", process_type="dyeing",
            required_power_kw=800.0, required_temperature_c=145.0, max_temperature_c=200.0, priority=1,
        )
    ]

    match_res = match_heat_sources_and_demands(
        factories=factories, heat_sources=sources, heat_demands=demands,
        min_temp_approach_c=15.0, max_distance_m=1000.0, pipe_loss_per_100m_pct=1.5,
    )
    assert len(match_res.matches) == 1

    for obj in ("maximize_savings", "minimize_co2", "maximize_heat_recovery"):
        opt = optimize_heat_allocation(
            factories=factories,
            heat_sources=sources,
            heat_demands=demands,
            storage_config={"max_charge_power_kw": 1000.0, "operating_temp_c": 300.0},
            orc_config={"max_thermal_input_kw": 1000.0, "min_input_temp_c": 120.0},
            settings={"duration_hours": 4, "min_temp_approach_c": 15.0, "pipe_loss_per_100m_pct": 1.5},
            objective=obj,  # type: ignore[arg-type]
        )
        assert opt.solver_status == "feasible"
        assert len(opt.allocations) >= 1
