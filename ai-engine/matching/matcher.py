"""Heat-source to heat-demand matching implementation (owned by Member 3)."""

from __future__ import annotations

import math
from datetime import datetime, timezone
from uuid import UUID

from contracts import (
    AIMatchResultData,
    FactoryData,
    HeatDemandData,
    HeatMatchCandidateData,
    HeatSourceData,
)


def calculate_distance_m(factory_a: FactoryData, factory_b: FactoryData) -> float:
    """Compute Euclidean 3D distance in meters between two factories."""
    if factory_a.id == factory_b.id:
        return 0.0
    dx = factory_a.coordinates.x_m - factory_b.coordinates.x_m
    dy = factory_a.coordinates.y_m - factory_b.coordinates.y_m
    dz = factory_a.coordinates.z_m - factory_b.coordinates.z_m
    return float(math.sqrt(dx * dx + dy * dy + dz * dz))


def check_temperature_compatibility(
    source_temp_c: float,
    required_temp_c: float,
    min_temp_approach_c: float,
    max_temp_c: float | None = None,
) -> tuple[bool, float]:
    """Check pinch temperature compatibility and return (is_compatible, temp_margin_c)."""
    temp_margin_c = source_temp_c - min_temp_approach_c - required_temp_c
    if temp_margin_c < 0.0:
        return False, temp_margin_c
    if max_temp_c is not None and source_temp_c > max_temp_c:
        return False, temp_margin_c
    return True, temp_margin_c


def match_heat_sources_and_demands(
    factories: list[FactoryData],
    heat_sources: list[HeatSourceData],
    heat_demands: list[HeatDemandData],
    min_temp_approach_c: float,
    max_distance_m: float,
    pipe_loss_per_100m_pct: float,
) -> AIMatchResultData:
    """Rank feasible heat-source and heat-demand pairs respecting pinch temperature and distance."""
    factory_map: dict[UUID, FactoryData] = {f.id: f for f in factories}
    candidates: list[HeatMatchCandidateData] = []

    for source in heat_sources:
        if not source.is_active:
            continue
        available_kw = source.recoverable_power_kw * source.availability_factor
        if available_kw <= 0.0:
            continue
        src_factory = factory_map.get(source.factory_id)
        if src_factory is None or not src_factory.is_active:
            continue

        for demand in heat_demands:
            if not demand.is_active or demand.required_power_kw <= 0.0:
                continue
            dst_factory = factory_map.get(demand.factory_id)
            if dst_factory is None or not dst_factory.is_active:
                continue

            is_temp_ok, temp_margin_c = check_temperature_compatibility(
                source_temp_c=source.temperature_c,
                required_temp_c=demand.required_temperature_c,
                min_temp_approach_c=min_temp_approach_c,
                max_temp_c=demand.max_temperature_c,
            )
            if not is_temp_ok:
                continue

            distance_m = calculate_distance_m(src_factory, dst_factory)
            if distance_m > max_distance_m:
                continue

            estimated_loss_pct = (
                min(100.0, (distance_m / 100.0) * pipe_loss_per_100m_pct)
                if distance_m > 0.0
                else 0.0
            )
            deliverable_kw = available_kw * (1.0 - estimated_loss_pct / 100.0)
            feasible_power_kw = min(deliverable_kw, demand.required_power_kw)
            if feasible_power_kw <= 0.0:
                continue

            # Score components in [0, 100]:
            # - Power coverage (up to 40 pts)
            # - Distance / loss efficiency (up to 30 pts, bonus for internal reuse)
            # - Exergy / temperature match quality (up to 20 pts)
            # - Demand priority (up to 10 pts)
            coverage_ratio = min(1.0, feasible_power_kw / demand.required_power_kw)
            coverage_score = 40.0 * coverage_ratio

            if src_factory.id == dst_factory.id:
                distance_score = 30.0
            else:
                dist_ratio = max(0.0, 1.0 - (distance_m / max(max_distance_m, 1e-6)))
                distance_score = 25.0 * dist_ratio * (1.0 - estimated_loss_pct / 100.0)

            # Closer positive temp_margin_c means better exergy match (avoid wasting high-grade heat)
            exergy_penalty = min(1.0, temp_margin_c / 150.0)
            temp_score = 20.0 * (1.0 - 0.5 * exergy_penalty)

            priority_norm = max(1, min(5, demand.priority)) / 5.0
            priority_score = 10.0 * priority_norm

            match_score = round(
                min(100.0, max(0.01, coverage_score + distance_score + temp_score + priority_score)),
                2,
            )

            candidates.append(
                HeatMatchCandidateData(
                    source_id=source.id,
                    demand_id=demand.id,
                    source_factory_id=src_factory.id,
                    destination_factory_id=dst_factory.id,
                    match_score=match_score,
                    feasible_power_kw=round(feasible_power_kw, 3),
                    distance_m=round(distance_m, 2),
                    temp_margin_c=round(temp_margin_c, 2),
                    estimated_loss_pct=round(estimated_loss_pct, 3),
                )
            )

    candidates.sort(key=lambda c: (-c.match_score, -c.feasible_power_kw, c.distance_m))
    return AIMatchResultData(
        generated_at=datetime.now(timezone.utc),
        matches=candidates,
    )
