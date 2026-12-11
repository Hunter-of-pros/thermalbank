"""Intelligent recommendation generator implementation."""

from __future__ import annotations

from datetime import datetime, timezone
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
    """Generate ranked recommendations grounded in active factory, source, and demand data."""
    recs: list[RecommendationData] = []
    now = datetime.now(timezone.utc)
    active_sources = [s for s in heat_sources if s.is_active]
    active_demands = [d for d in heat_demands if d.is_active]
    all_factory_ids = [f.id for f in factories]

    total_supply_kw = sum(s.recoverable_power_kw * s.availability_factor for s in active_sources)
    total_demand_kw = sum(d.required_power_kw for d in active_demands)

    if total_supply_kw > 0 and total_demand_kw > 0:
        matchable_kw = min(total_supply_kw, total_demand_kw)
        recs.append(
            RecommendationData(
                id=uuid4(),
                category="heat_matching",
                severity="opportunity",
                title="Direct Inter-Facility Waste Heat Recovery",
                description=(
                    f"{matchable_kw:.0f} kW of recoverable waste heat can directly offset "
                    f"active process heat demands across {len(factories)} facilities."
                ),
                affected_factory_ids=all_factory_ids,
                estimated_heat_recovery_kwh=round(matchable_kw * 24, 2),
                estimated_cost_savings_usd=round(matchable_kw * 24 * 0.045, 2),
                estimated_co2_reduction_kg=round(matchable_kw * 24 * 0.202, 2),
                confidence_score=0.88,
                recommended_action={"target": "heat_network", "matchable_kw": round(matchable_kw, 2)},
                created_at=now,
            )
        )

    flexible_demands = [d for d in active_demands if d.flexible]
    if flexible_demands and total_supply_kw > total_demand_kw * 0.5:
        flex_kw = sum(d.required_power_kw for d in flexible_demands)
        recs.append(
            RecommendationData(
                id=uuid4(),
                category="storage_dispatch",
                severity="info",
                title="Buffer Flexible Loads with Thermal Storage",
                description=(
                    f"{len(flexible_demands)} flexible demand(s) totaling {flex_kw:.0f} kW "
                    "can be shifted using central thermal energy storage."
                ),
                affected_factory_ids=list({d.factory_id for d in flexible_demands}),
                estimated_heat_recovery_kwh=round(flex_kw * 4, 2),
                estimated_cost_savings_usd=round(flex_kw * 4 * 0.045, 2),
                estimated_co2_reduction_kg=round(flex_kw * 4 * 0.202, 2),
                confidence_score=0.82,
                recommended_action={"target": "thermal_storage", "flexible_kw": round(flex_kw, 2)},
                created_at=now,
            )
        )

    high_temp_sources = [s for s in active_sources if s.temperature_c >= 200.0]
    if high_temp_sources:
        ht_kw = sum(s.recoverable_power_kw for s in high_temp_sources)
        recs.append(
            RecommendationData(
                id=uuid4(),
                category="orc_operation",
                severity="opportunity",
                title="ORC Power Generation from High-Grade Heat",
                description=(
                    f"{len(high_temp_sources)} source(s) >= 200°C ({ht_kw:.0f} kW) are suitable "
                    "for Organic Rankine Cycle electricity generation during off-peak demand."
                ),
                affected_factory_ids=list({s.factory_id for s in high_temp_sources}),
                estimated_heat_recovery_kwh=round(ht_kw * 0.165 * 12, 2),
                estimated_cost_savings_usd=round(ht_kw * 0.165 * 12 * 0.10, 2),
                estimated_co2_reduction_kg=round(ht_kw * 0.165 * 12 * 0.45, 2),
                confidence_score=0.85,
                recommended_action={"target": "orc_unit", "high_grade_kw": round(ht_kw, 2)},
                created_at=now,
            )
        )

    if category_filter:
        recs = [r for r in recs if r.category == category_filter]
    return recs
