"""Heat recovery calculation module (owned by Member 4)."""

from .contracts import HeatSourceData


def calculate_recoverable_heat_kw(source: HeatSourceData, ambient_temp_c: float) -> float:
    """Compute physically recoverable thermal power (kW) bounded by source limits."""
    raise NotImplementedError("Member 4 implements heat recovery calculation here.")
