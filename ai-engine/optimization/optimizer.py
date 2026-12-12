"""Smart heat allocation optimization implementation."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import UUID, uuid4

from contracts import (
    AIOptimizeResultData,
    FactoryData,
    HeatAllocationProposal,
    HeatDemandData,
    HeatSourceData,
    OptimizationObjective,
)
from matching.matcher import match_heat_sources_and_demands
from recommendations.advisor import generate_recommendations


def optimize_heat_allocation(
    factories: list[FactoryData],
    heat_sources: list[HeatSourceData],
    heat_demands: list[HeatDemandData],
    storage_config: dict[str, Any],
    orc_config: dict[str, Any],
    settings: dict[str, Any],
    objective: OptimizationObjective = "maximize_savings",
) -> AIOptimizeResultData:
    """Produce constrained HeatAllocationProposal list without double-allocating any source."""
    match_result = match_heat_sources_and_demands(
        factories=factories,
        heat_sources=heat_sources,
        heat_demands=heat_demands,
        min_temp_approach_c=float(settings.get("min_temp_approach_c", 10.0)),
        max_distance_m=2000.0,
        pipe_loss_per_100m_pct=float(settings.get("pipe_loss_per_100m_pct", 1.5)),
    )

    remaining_source_kw: dict[UUID, float] = {
        s.id: s.recoverable_power_kw * s.availability_factor for s in heat_sources if s.is_active
    }
    remaining_demand_kw: dict[UUID, float] = {
        d.id: d.required_power_kw for d in heat_demands if d.is_active
    }
    source_map = {s.id: s for s in heat_sources}
    demand_map = {d.id: d for d in heat_demands}
    min_approach = float(settings.get("min_temp_approach_c", 15.0))

    def _candidate_rank(c: Any) -> float:
        dem = demand_map.get(c.demand_id)
        prio_bonus = (6 - (dem.priority if dem else 3)) * 0.05
        loss_factor = max(0.0, 1.0 - c.estimated_loss_pct / 100.0)
        if objective == "minimize_co2":
            return c.feasible_power_kw * loss_factor + 0.1 * c.match_score + prio_bonus
        if objective == "maximize_heat_recovery":
            return c.feasible_power_kw + 0.2 * c.match_score + prio_bonus
        # maximize_savings
        return c.match_score + 0.5 * loss_factor + prio_bonus

    ranked_matches = sorted(match_result.matches, key=_candidate_rank, reverse=True)

    allocations: list[HeatAllocationProposal] = []
    for candidate in ranked_matches:
        avail = remaining_source_kw.get(candidate.source_id, 0.0)
        needed = remaining_demand_kw.get(candidate.demand_id, 0.0)
        if avail <= 0 or needed <= 0:
            continue

        alloc_kw = min(avail, needed, candidate.feasible_power_kw)
        if alloc_kw <= 0:
            continue

        src = source_map[candidate.source_id]
        duration_h = float(settings.get("duration_hours", 24))
        target_type = "internal_reuse" if candidate.source_factory_id == candidate.destination_factory_id else "factory_transfer"
        allocations.append(
            HeatAllocationProposal(
                id=uuid4(),
                source_id=candidate.source_id,
                source_factory_id=candidate.source_factory_id,
                target_type=target_type,
                target_id=candidate.demand_id,
                target_factory_id=candidate.destination_factory_id,
                allocated_power_kw=round(alloc_kw, 2),
                allocated_energy_kwh=round(alloc_kw * duration_h, 2),
                source_temp_c=src.temperature_c,
                delivered_temp_c=round(src.temperature_c - 5.0, 2),
                transfer_loss_kw=round(alloc_kw * (candidate.estimated_loss_pct / 100.0), 2),
                distance_m=candidate.distance_m,
                priority_score=candidate.match_score,
            )
        )
        remaining_source_kw[candidate.source_id] = avail - alloc_kw
        remaining_demand_kw[candidate.demand_id] = needed - alloc_kw

    storage_cap_kw = float(storage_config.get("max_charge_power_kw", 0.0)) if settings.get("enable_storage", True) else 0.0
    storage_op_temp = float(storage_config.get("operating_temp_c", 280.0))
    orc_cap_kw = float(orc_config.get("max_thermal_input_kw", 0.0)) if settings.get("enable_orc", True) else 0.0
    orc_min_temp = float(orc_config.get("min_input_temp_c", 120.0))

    for src_id, surplus_kw in remaining_source_kw.items():
        if surplus_kw <= 0:
            continue
        src = source_map[src_id]
        duration_h = float(settings.get("duration_hours", 24))
        if storage_cap_kw > 0 and (src.temperature_c - min_approach >= storage_op_temp):
            charge_kw = min(surplus_kw, storage_cap_kw)
            allocations.append(
                HeatAllocationProposal(
                    id=uuid4(),
                    source_id=src_id,
                    source_factory_id=src.factory_id,
                    target_type="thermal_storage",
                    target_id=None,
                    target_factory_id=None,
                    allocated_power_kw=round(charge_kw, 2),
                    allocated_energy_kwh=round(charge_kw * duration_h, 2),
                    source_temp_c=src.temperature_c,
                    delivered_temp_c=src.temperature_c,
                    transfer_loss_kw=0.0,
                    distance_m=0.0,
                    priority_score=0.7,
                )
            )
            storage_cap_kw -= charge_kw
            surplus_kw -= charge_kw

        if surplus_kw > 0 and orc_cap_kw > 0 and src.temperature_c >= orc_min_temp:
            orc_kw = min(surplus_kw, orc_cap_kw)
            allocations.append(
                HeatAllocationProposal(
                    id=uuid4(),
                    source_id=src_id,
                    source_factory_id=src.factory_id,
                    target_type="orc_unit",
                    target_id=None,
                    target_factory_id=None,
                    allocated_power_kw=round(orc_kw, 2),
                    allocated_energy_kwh=round(orc_kw * duration_h, 2),
                    source_temp_c=src.temperature_c,
                    delivered_temp_c=src.temperature_c,
                    transfer_loss_kw=0.0,
                    distance_m=0.0,
                    priority_score=0.7,
                )
            )
            orc_cap_kw -= orc_kw

    total_alloc_kw = sum(a.allocated_power_kw for a in allocations)
    recs = generate_recommendations(factories, heat_sources, heat_demands)

    return AIOptimizeResultData(
        optimization_id=uuid4(),
        solver_status="feasible",
        objective_value=round(total_alloc_kw, 2),
        allocations=allocations,
        recommendations=recs,
        generated_at=datetime.now(timezone.utc),
    )
