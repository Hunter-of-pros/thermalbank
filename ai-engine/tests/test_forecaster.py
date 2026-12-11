"""Focused regression tests for AI demand forecasting."""

import sys
from pathlib import Path
from uuid import uuid4

_AI_DIR = str(Path(__file__).resolve().parents[1])
if _AI_DIR not in sys.path:
    sys.path.insert(0, _AI_DIR)

from contracts import FactoryData, HeatDemandData  # noqa: E402
from forecasting.forecaster import forecast_heat_demand  # noqa: E402


def test_forecast_with_and_without_historical_series() -> None:
    factory_id = uuid4()
    factory = FactoryData(
        id=factory_id,
        name="Test Textile",
        factory_type="textile",
        role="consumer",
        coordinates={"x_m": 0.0, "y_m": 0.0, "z_m": 0.0},
        is_active=True,
    )
    demands = [
        HeatDemandData(
            id=uuid4(),
            factory_id=factory_id,
            name="Dyeing Vat",
            process_type="dyeing",
            required_power_kw=1000.0,
            required_temperature_c=140.0,
            max_temperature_c=200.0,
            priority=1,
            flexible=True,
            is_active=True,
        )
    ]

    # Without historical_series -> 0.85 baseline capacity factor
    baseline = forecast_heat_demand(factory=factory, demands=demands, horizon_hours=6)
    assert len(baseline.points) == 6
    assert baseline.points[0].predicted_demand_kw == 850.0
    assert baseline.points[0].lower_bound_kw == 765.0
    assert baseline.points[0].upper_bound_kw == 935.0

    # With historical_series -> uses mean of supplied series
    hist = [{"demand_kw": 600.0}, {"demand_kw": 800.0}]
    from_hist = forecast_heat_demand(
        factory=factory,
        demands=demands,
        horizon_hours=4,
        historical_series=hist,
    )
    assert len(from_hist.points) == 4
    assert from_hist.points[0].predicted_demand_kw == 700.0
