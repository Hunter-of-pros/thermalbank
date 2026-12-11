"""Intelligent recommendation generator interface (owned by Member 3)."""

from __future__ import annotations

from typing import Any

from contracts import FactoryData, HeatDemandData, HeatSourceData, RecommendationData


def generate_recommendations(
    factories: list[FactoryData],
    heat_sources: list[HeatSourceData],
    heat_demands: list[HeatDemandData],
    simulation_result: dict[str, Any] | None = None,
    category_filter: str | None = None,
) -> list[RecommendationData]:
    """Generate ranked recommendations grounded in simulation outputs."""
    raise NotImplementedError("Member 3 implements recommendation generation here.")
