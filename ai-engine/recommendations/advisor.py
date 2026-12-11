"""Intelligent recommendation generator interface (owned by Member 3)."""

from __future__ import annotations

from typing import Any
from uuid import uuid4

from contracts import FactoryData, HeatDemandData, HeatSourceData, RecommendationData


def generate_recommendations(
    factories: list[FactoryData],
    heat_sources: list[HeatSourceData],
    heat_demands: list[HeatDemandData],
    simulation_result: dict[str, Any] | None = None,
    category_filter: str | None = None,
) -> list[RecommendationData]:
    """Generate ranked recommendations grounded in simulation outputs."""
    recs: list[RecommendationData] = []
    dem_by_fac: dict[Any, float] = {}
    for d in heat_demands:
        if d.is_active:
            dem_by_fac[d.factory_id] = dem_by_fac.get(d.factory_id, 0.0) + d.required_power_kw

    for src in heat_sources:
        if not src.is_active:
            continue
        surplus_kw = max(0.0, src.recoverable_power_kw * src.availability_factor - dem_by_fac.get(src.factory_id, 0.0))
        if surplus_kw <= 0.0:
            continue

        if (category_filter is None or category_filter == "storage") and surplus_kw >= 50.0:
            recs.append(
                RecommendationData(
                    id=uuid4(),
                    category="storage",
                    priority=2,
                    title=f"Evaluate Thermal Energy Storage for {src.name}",
                    description=f"Surplus {round(surplus_kw, 2)} kW at {src.temperature_c}C may be buffered in TES; requires simulation-engine validation.",
                    affected_factory_ids=[src.factory_id],
                    estimated_savings_pct=0.0,
                    estimated_co2_reduction_kg=0.0,
                    action_payload={"source_id": str(src.id), "surplus_kw": round(surplus_kw, 2)},
                )
            )
        if (category_filter is None or category_filter == "orc") and src.temperature_c >= 150.0 and surplus_kw >= 50.0:
            recs.append(
                RecommendationData(
                    id=uuid4(),
                    category="orc",
                    priority=3,
                    title=f"Evaluate ORC Power Generation for {src.name}",
                    description=f"High-temperature surplus ({round(surplus_kw, 2)} kW at {src.temperature_c}C) is an ORC candidate; requires simulation-engine validation.",
                    affected_factory_ids=[src.factory_id],
                    estimated_savings_pct=0.0,
                    estimated_co2_reduction_kg=0.0,
                    action_payload={"source_id": str(src.id), "surplus_kw": round(surplus_kw, 2)},
                )
            )

    recs.sort(key=lambda r: r.priority)
    return recs
