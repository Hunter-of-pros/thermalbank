"""Heat demand forecasting interface (owned by Member 3)."""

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
    """Forecast factory thermal demand for 1..168 hours ahead."""
    if not (1 <= horizon_hours <= 168):
        raise ValueError("horizon_hours must satisfy 1 <= horizon_hours <= 168.")

    active_demands = [d for d in demands if d.is_active and (demand_id is None or d.id == demand_id)]
    base_kw = sum(d.required_power_kw for d in active_demands)
    req_temp = max((d.required_temperature_c for d in active_demands), default=100.0)
    if historical_series:
        vals = [float(r["heat_demand_kw"]) for r in historical_series if "heat_demand_kw" in r and r["heat_demand_kw"] is not None]
        if vals:
            base_kw = sum(vals[-24:]) / len(vals[-24:])

    base_kw = max(0.0, round(base_kw, 2))
    now = datetime.now(timezone.utc)
    points = [
        ForecastPointData(
            timestamp=now + timedelta(hours=h),
            hour_offset=h,
            predicted_demand_kw=base_kw,
            predicted_temp_c=req_temp,
            lower_bound_kw=round(base_kw * 0.9, 2),
            upper_bound_kw=round(base_kw * 1.1, 2),
        )
        for h in range(1, horizon_hours + 1)
    ]
    return ForecastResultData(
        forecast_id=uuid4(),
        factory_id=factory.id,
        demand_id=demand_id,
        generated_at=now,
        horizon_hours=horizon_hours,
        model_name="moving_average_24h",
        points=points,
    )
