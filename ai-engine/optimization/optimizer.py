"""Smart heat allocation optimization interface (owned by Member 3)."""

from __future__ import annotations

from typing import Any

from contracts import (
    AIOptimizeResultData,
    FactoryData,
    HeatDemandData,
    HeatSourceData,
    OptimizationObjective,
)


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
    raise NotImplementedError("Member 3 implements allocation optimization here.")
