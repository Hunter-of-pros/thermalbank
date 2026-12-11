"""Smart heat allocation optimization interface (owned by Member 3)."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

import numpy as np
from scipy.optimize import linprog

from contracts import (
    AIOptimizeResultData,
    FactoryData,
    HeatAllocationProposal,
    HeatDemandData,
    HeatSourceData,
    OptimizationObjective,
)
from matching.matcher import match_heat_sources_and_demands


def optimize_heat_allocation(
    factories: list[FactoryData],
    heat_sources: list[HeatSourceData],
    heat_demands: list[HeatDemandData],
    storage_config: dict[str, Any],
    orc_config: dict[str, Any],
    settings: dict[str, Any],
    objective: OptimizationObjective = "maximize_savings",
) -> AIOptimizeResultData:
    """Produce constrained HeatAllocation proposals without double-allocating any source."""
    min_temp_approach_c = float(settings.get("min_temp_approach_c", 10.0))
    max_distance_m = float(settings.get("max_distance_m", 35000.0))
    pipe_loss_per_100m_pct = float(settings.get("pipe_loss_per_100m_pct", 0.0))
    timestep_hours = float(settings.get("timestep_hours", 1.0))

    match_res = match_heat_sources_and_demands(
        factories=factories,
        heat_sources=heat_sources,
        heat_demands=heat_demands,
        min_temp_approach_c=min_temp_approach_c,
        max_distance_m=max_distance_m,
        pipe_loss_per_100m_pct=pipe_loss_per_100m_pct,
    )

    if not match_res.matches:
        return AIOptimizeResultData(
            generated_at=datetime.now(timezone.utc),
            objective=objective,
            expected_total_recovery_kwh=0.0,
            allocations=[],
        )

    src_map = {s.id: s for s in heat_sources}
    dem_map = {d.id: d for d in heat_demands}

    matches = match_res.matches
    c_vec = np.array([-max(0.01, m.match_score) for m in matches], dtype=float)
    a_ub = []
    b_ub = []

    for src_id, src in src_map.items():
        row_vec = [1.0 if m.source_id == src_id else 0.0 for m in matches]
        if any(row_vec):
            a_ub.append(row_vec)
            b_ub.append(max(0.0, src.recoverable_power_kw * src.availability_factor))

    for dem_id, dem in dem_map.items():
        row_vec = [1.0 if m.demand_id == dem_id else 0.0 for m in matches]
        if any(row_vec):
            a_ub.append(row_vec)
            b_ub.append(max(0.0, dem.required_power_kw))

    res_lp = linprog(
        c=c_vec,
        A_ub=np.array(a_ub, dtype=float),
        b_ub=np.array(b_ub, dtype=float),
        bounds=(0.0, None),
        method="highs",
    )
    if not res_lp.success:
        raise RuntimeError(f"Optimization failed: {res_lp.message}")

    proposals: list[HeatAllocationProposal] = []
    total_kwh = 0.0
    for m, val in zip(matches, res_lp.x):
        kw = round(float(val), 4)
        if kw <= 1e-6:
            continue
        kwh = round(kw * timestep_hours, 4)
        total_kwh += kwh
        src = src_map[m.source_id]
        proposals.append(
            HeatAllocationProposal(
                id=uuid4(),
                source_id=m.source_id,
                source_factory_id=m.source_factory_id,
                target_type="factory_transfer",
                target_id=m.demand_id,
                target_factory_id=m.destination_factory_id,
                allocated_power_kw=kw,
                allocated_energy_kwh=kwh,
                source_temp_c=src.temperature_c,
                delivered_temp_c=src.temperature_c,
                transfer_loss_kw=0.0,
                distance_m=m.distance_m,
                priority_score=m.match_score,
            )
        )

    return AIOptimizeResultData(
        generated_at=datetime.now(timezone.utc),
        objective=objective,
        expected_total_recovery_kwh=round(total_kwh, 4),
        allocations=proposals,
    )
