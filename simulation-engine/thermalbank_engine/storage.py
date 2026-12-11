"""Thermal energy storage dynamics module (owned by Member 4)."""

from .contracts import StorageConfigurationData, StorageSimulationSummaryData


def simulate_storage(
    storage_config: StorageConfigurationData,
    timestep_hours: float,
    charge_power_profile_kw: list[float],
    discharge_power_profile_kw: list[float],
) -> tuple[StorageSimulationSummaryData, list[float], list[float]]:
    """Simulate SoC, energy series, and losses within [min_soc_pct, max_soc_pct]."""
    raise NotImplementedError("Member 4 implements storage charge/discharge dynamics here.")
