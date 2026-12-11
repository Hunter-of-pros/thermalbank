"""Heat-source to heat-demand matching interface (owned by Member 3)."""

from __future__ import annotations

from contracts import AIMatchResultData, FactoryData, HeatDemandData, HeatSourceData


def match_heat_sources_and_demands(
    factories: list[FactoryData],
    heat_sources: list[HeatSourceData],
    heat_demands: list[HeatDemandData],
    min_temp_approach_c: float,
    max_distance_m: float,
    pipe_loss_per_100m_pct: float,
) -> AIMatchResultData:
    """Rank feasible heat-source and heat-demand pairs respecting pinch temperature and distance."""
    raise NotImplementedError("Member 3 implements heat matching logic here.")
