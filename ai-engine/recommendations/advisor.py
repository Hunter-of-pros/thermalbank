"""Intelligent recommendation generator implementation (owned by Member 3)."""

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
    """Generate ranked recommendations grounded in simulation outputs."""
    now = datetime.now(timezone.utc)
    recommendations: list[RecommendationData] = []
    active_factory_ids = [f.id for f in factories if f.is_active]

    if simulation_result:
        eb = simulation_result.get("energy_balance", {})
        rejected_kwh = float(eb.get("total_rejected_heat_kwh", 0.0) or 0.0)
        recovered_kwh = float(eb.get("total_recoverable_heat_kwh", 0.0) or 0.0)
        if rejected_kwh > 100.0 and recovered_kwh > 0.0:
            rejection_pct = (rejected_kwh / recovered_kwh) * 100.0
            recommendations.append(
                RecommendationData(
                    id=uuid4(),
                    category="efficiency_upgrade",
                    severity="warning" if rejection_pct > 30.0 else "opportunity",
                    title=f"Reduce {rejected_kwh:.0f} kWh of rejected waste heat ({rejection_pct:.1f}%)",
                    description=(
                        f"Simulation shows {rejected_kwh:.1f} kWh of recoverable heat was rejected. "
                        "Consider expanding inter-factory piping or thermal storage capacity."
                    ),
                    affected_factory_ids=active_factory_ids,
                    estimated_heat_recovery_kwh=round(rejected_kwh * 0.5, 2),
                    estimated_cost_savings_usd=round(rejected_kwh * 0.5 * 0.045, 2),
                    estimated_co2_reduction_kg=round(rejected_kwh * 0.5 * 0.22, 2),
                    confidence_score=0.88,
                    recommended_action={"action": "expand_recovery_network", "rejected_kwh": rejected_kwh},
                    created_at=now,
                )
            )

    high_temp_sources = [s for s in heat_sources if s.is_active and s.temperature_c >= 120.0]
    if high_temp_sources:
        total_ht_kw = sum(s.recoverable_power_kw * s.availability_factor for s in high_temp_sources)
        est_elec_kwh = total_ht_kw * 24.0 * 0.14
        recommendations.append(
            RecommendationData(
                id=uuid4(),
                category="orc_operation",
                severity="opportunity",
                title=f"Dispatch {len(high_temp_sources)} high-temperature sources to ORC",
                description=(
                    f"{total_ht_kw:.1f} kW of >=120°C heat is available for Organic Rankine Cycle "
                    "electricity generation during low thermal demand periods."
                ),
                affected_factory_ids=list({s.factory_id for s in high_temp_sources}),
                estimated_heat_recovery_kwh=round(total_ht_kw * 24.0, 2),
                estimated_cost_savings_usd=round(est_elec_kwh * 0.12, 2),
                estimated_co2_reduction_kg=round(est_elec_kwh * 0.45, 2),
                confidence_score=0.85,
                recommended_action={"action": "enable_orc_dispatch", "source_count": len(high_temp_sources)},
                created_at=now,
            )
        )

    if heat_sources and heat_demands:
        recommendations.append(
            RecommendationData(
                id=uuid4(),
                category="heat_matching",
                severity="info",
                title="Run pinch-aware heat-matching optimization",
                description=(
                    f"Evaluate {len(heat_sources)} active sources against {len(heat_demands)} demands "
                    "to prioritize internal reuse before inter-factory transfer."
                ),
                affected_factory_ids=active_factory_ids,
                estimated_heat_recovery_kwh=round(
                    sum(s.recoverable_power_kw * s.availability_factor for s in heat_sources) * 12.0, 2
                ),
                estimated_cost_savings_usd=round(
                    sum(s.recoverable_power_kw * s.availability_factor for s in heat_sources) * 12.0 * 0.045, 2
                ),
                estimated_co2_reduction_kg=round(
                    sum(s.recoverable_power_kw * s.availability_factor for s in heat_sources) * 12.0 * 0.22, 2
                ),
                confidence_score=0.90,
                recommended_action={"action": "run_optimize_allocation"},
                created_at=now,
            )
        )

    if category_filter is not None:
        recommendations = [r for r in recommendations if r.category == category_filter]

    recommendations.sort(key=lambda r: (-r.estimated_cost_savings_usd, -r.confidence_score))
    return recommendations
