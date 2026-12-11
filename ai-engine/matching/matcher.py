"""Heat-source to heat-demand matching implementation."""

from __future__ import annotations

import math
from datetime import datetime, timezone

from contracts import AIMatchResultData, FactoryData, HeatDemandData, HeatMatchCandidateData, HeatSourceData


def _distance_m(f1: FactoryData, f2: FactoryData) -> float:
    c1 = f1.coordinates
    c2 = f2.coordinates
    dx = float(c1.get("x_m", 0.0)) - float(c2.get("x_m", 0.0))
    dy = float(c1.get("y_m", 0.0)) - float(c2.get("y_m", 0.0))
    dz = float(c1.get("z_m", 0.0)) - float(c2.get("z_m", 0.0))
    return math.sqrt(dx * dx + dy * dy + dz * dz)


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
    matches: list[HeatMatchCandidateData] = []

    for src in heat_sources:
        if not src.is_active:
            continue
        src_factory = factory_map.get(src.factory_id)
        if not src_factory:
            continue

        available_kw = src.recoverable_power_kw * src.availability_factor
        if available_kw <= 0:
            continue

        for dem in heat_demands:
            if not dem.is_active:
                continue
            dem_factory = factory_map.get(dem.factory_id)
            if not dem_factory:
                continue

            temp_margin = src.temperature_c - dem.required_temperature_c
            if temp_margin < min_temp_approach_c:
                continue
            if dem.max_temperature_c is not None and src.temperature_c > dem.max_temperature_c:
                continue

            dist = _distance_m(src_factory, dem_factory)
            if dist > max_distance_m:
                continue

            loss_pct = min(95.0, (dist / 100.0) * pipe_loss_per_100m_pct)
            delivered_factor = max(0.0, 1.0 - loss_pct / 100.0)
            feasible_kw = min(available_kw * delivered_factor, dem.required_power_kw)
            if feasible_kw <= 0:
                continue

            dist_score = 1.0 - (dist / max(max_distance_m, 1.0))
            coverage_score = min(1.0, feasible_kw / max(dem.required_power_kw, 1.0))
            temp_score = min(1.0, temp_margin / max(min_temp_approach_c + 100.0, 1.0))
            match_score = round(0.4 * coverage_score + 0.35 * dist_score + 0.25 * temp_score, 4)

            matches.append(
                HeatMatchCandidateData(
                    source_id=src.id,
                    demand_id=dem.id,
                    source_factory_id=src.factory_id,
                    destination_factory_id=dem.factory_id,
                    match_score=match_score,
                    feasible_power_kw=round(feasible_kw, 2),
                    distance_m=round(dist, 2),
                    temp_margin_c=round(temp_margin, 2),
                    estimated_loss_pct=round(loss_pct, 2),
                )
            )

    matches.sort(key=lambda m: m.match_score, reverse=True)
    return AIMatchResultData(
        generated_at=datetime.now(timezone.utc),
        matches=matches,
    )
