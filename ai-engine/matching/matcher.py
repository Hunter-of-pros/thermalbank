"""Heat-source to heat-demand matching interface (owned by Member 3)."""

from __future__ import annotations

import math
from datetime import datetime, timezone

from contracts import (
    AIMatchResultData,
    CoordinatesData,
    FactoryData,
    HeatDemandData,
    HeatMatchCandidateData,
    HeatSourceData,
)


def _euclidean_distance_m(a: CoordinatesData, b: CoordinatesData) -> float:
    return math.sqrt((a.x_m - b.x_m) ** 2 + (a.y_m - b.y_m) ** 2 + (a.z_m - b.z_m) ** 2)


def match_heat_sources_and_demands(
    factories: list[FactoryData],
    heat_sources: list[HeatSourceData],
    heat_demands: list[HeatDemandData],
    min_temp_approach_c: float,
    max_distance_m: float,
    pipe_loss_per_100m_pct: float,
) -> AIMatchResultData:
    """Rank feasible heat-source and heat-demand pairs respecting pinch temperature and distance."""
    factory_map = {f.id: f for f in factories}
    candidates: list[HeatMatchCandidateData] = []

    for src in heat_sources:
        if not src.is_active:
            continue
        src_factory = factory_map.get(src.factory_id)
        if src_factory is None or not src_factory.is_active:
            continue
        available_kw = max(0.0, src.recoverable_power_kw * src.availability_factor)
        if available_kw <= 0.0:
            continue

        for dem in heat_demands:
            if not dem.is_active or dem.required_power_kw <= 0.0:
                continue
            dst_factory = factory_map.get(dem.factory_id)
            if dst_factory is None or not dst_factory.is_active:
                continue

            temp_margin_c = src.temperature_c - min_temp_approach_c - dem.required_temperature_c
            if temp_margin_c < 0.0:
                continue

            distance_m = _euclidean_distance_m(src_factory.coordinates, dst_factory.coordinates)
            if distance_m > max_distance_m:
                continue

            feasible_power_kw = min(available_kw, dem.required_power_kw)
            estimated_loss_pct = min(100.0, (distance_m / 100.0) * pipe_loss_per_100m_pct)
            distance_score = max(0.0, 1.0 - (distance_m / max_distance_m)) if max_distance_m > 0 else 1.0
            temp_score = min(1.0, temp_margin_c / 100.0)
            power_score = min(1.0, feasible_power_kw / max(dem.required_power_kw, 1.0))
            match_score = round(0.45 * power_score + 0.35 * distance_score + 0.20 * temp_score, 4)

            candidates.append(
                HeatMatchCandidateData(
                    source_id=src.id,
                    demand_id=dem.id,
                    source_factory_id=src.factory_id,
                    destination_factory_id=dem.factory_id,
                    match_score=match_score,
                    feasible_power_kw=round(feasible_power_kw, 2),
                    distance_m=round(distance_m, 2),
                    temp_margin_c=round(temp_margin_c, 2),
                    estimated_loss_pct=round(estimated_loss_pct, 2),
                )
            )

    candidates.sort(key=lambda c: c.match_score, reverse=True)
    return AIMatchResultData(generated_at=datetime.now(timezone.utc), matches=candidates)
