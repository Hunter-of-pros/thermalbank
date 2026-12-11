"""Contract signature checks for ai-engine (Member 3)."""

import inspect
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from forecasting import forecast_heat_demand
from matching import match_heat_sources_and_demands
from optimization import optimize_heat_allocation
from recommendations import generate_recommendations


def test_ai_engine_public_signatures() -> None:
    assert "min_temp_approach_c" in inspect.signature(match_heat_sources_and_demands).parameters
    assert "objective" in inspect.signature(optimize_heat_allocation).parameters
    assert "horizon_hours" in inspect.signature(forecast_heat_demand).parameters
    assert "simulation_result" in inspect.signature(generate_recommendations).parameters
