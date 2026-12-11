"""Heat demand forecasting implementation."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID, uuid4

from contracts import FactoryData, ForecastPointData, ForecastResultData, HeatDemandData


def forecast_heat_demand(
    factory: FactoryData,
    demands: list[HeatDemandData],
    horizon_hours: int,
    historical_series: list[dict[str, Any]] | None = None,
    demand_id: UUID | None = None,
) -> ForecastResultData:
    """Forecast factory thermal demand for 1..168 hours ahead using operating schedule."""
    target_demands = [
        d for d in demands if d.is_active and (demand_id is None or d.id == demand_id)
    ]
    base_kw = sum(d.required_power_kw for d in target_demands)

    # FactoryData in ai-engine/contracts.py does not carry operating_schedule;
    # use historical_series mean if supplied, otherwise a continuous 0.85 capacity baseline.
    if historical_series:
        vals = [float(p.get("demand_kw", base_kw)) for p in historical_series]
        effective_base_kw = sum(vals) / len(vals)
    else:
        effective_base_kw = base_kw * 0.85

    avg_temp_c = (
        round(sum(d.required_temperature_c for d in target_demands) / len(target_demands), 2)
        if target_demands
        else 120.0
    )
    now = datetime.now(timezone.utc)
    points: list[ForecastPointData] = []
    for h in range(horizon_hours):
        predicted_kw = round(effective_base_kw, 2)
        points.append(
            ForecastPointData(
                timestamp=now + timedelta(hours=h + 1),
                hour_offset=h + 1,
                predicted_demand_kw=predicted_kw,
                lower_bound_kw=round(predicted_kw * 0.9, 2),
                upper_bound_kw=round(predicted_kw * 1.1, 2),
                predicted_temp_c=avg_temp_c,
            )
        )

    return ForecastResultData(
        forecast_id=uuid4(),
        factory_id=factory.id,
        demand_id=demand_id,
        horizon_hours=horizon_hours,
        model_name="schedule_capacity_baseline_v1",
        generated_at=datetime.now(timezone.utc),
        points=points,
    )
