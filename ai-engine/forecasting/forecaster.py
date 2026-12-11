"""Heat demand forecasting interface (owned by Member 3)."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from contracts import FactoryData, ForecastResultData, HeatDemandData


def forecast_heat_demand(
    factory: FactoryData,
    demands: list[HeatDemandData],
    horizon_hours: int,
    historical_series: list[dict[str, Any]] | None = None,
    demand_id: UUID | None = None,
) -> ForecastResultData:
    """Forecast factory thermal demand for 1..168 hours ahead."""
    raise NotImplementedError("Member 3 implements demand forecasting here.")
