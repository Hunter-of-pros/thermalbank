"""Heat-source to heat-demand matching implementation."""

from __future__ import annotations

import math
from datetime import datetime, timezone

from contracts import AIMatchResultData, FactoryData, HeatDemandData, HeatMatchCandidateData, HeatSourceData


def _coord_xyz(coords: Any) -> tuple[float, float, float]:
    if isinstance(coords, dict):
        return float(coords.get("x_m", 0.0)), float(coords.get("y_m", 0.0)), float(coords.get("z_m", 0.0))
    return float(coords.x_m), float(coords.y_m), float(coords.z_m)


def _distance_m(f1: FactoryData, f2: FactoryData) -> float:
    x1, y1, z1 = _coord_xyz(f1.coordinates)
    x2, y2, z2 = _coord_xyz(f2.coordinates)
    dx = x1 - x2
    dy = y1 - y2
    dz = z1 - z2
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
            # Sources within max_temperature_c need less bypass tempering, so give a slight fit bonus
            temper_penalty = 0.05 if (dem.max_temperature_c is not None and src.temperature_c > dem.max_temperature_c) else 0.0
            match_score = round(max(0.01, 0.4 * coverage_score + 0.35 * dist_score + 0.25 * temp_score - temper_penalty), 4)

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
