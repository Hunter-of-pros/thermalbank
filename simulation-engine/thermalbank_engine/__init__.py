"""ThermalBank Simulation Engine public API (owned by Member 4)."""

from .energy_balance import CONSERVATION_TOLERANCE_KWH, verify_energy_balance
from .orc import (
    calculate_orc_effective_efficiency_pct,
    calculate_orc_electricity_kwh,
    calculate_orc_rejected_heat_kwh,
    simulate_orc,
    simulate_orc_detailed,
)
from .recovery import (
    calculate_gross_waste_heat_kw,
    calculate_heat_recovery,
    calculate_recoverable_heat,
    calculate_recoverable_heat_kw,
    calculate_recovery_losses_kw,
    calculate_unrecovered_heat_kw,
    power_kw_to_energy_kwh,
)
from .rejected_heat import (
    RejectedHeatBreakdown,
    calculate_rejected_heat_breakdown_kwh,
    calculate_unallocated_recoverable_heat_kw,
    calculate_unallocated_recoverable_heat_kwh,
)
from .simulation import run_simulation
from .storage import (
    calculate_charging_energy_kwh,
    calculate_discharging_energy_kwh,
    calculate_storage_losses_kwh,
    simulate_storage,
)
from .transfer import (
    TemperatureCompatibilityResult,
    calculate_delivered_heat_kw,
    calculate_pipe_transfer,
    calculate_transfer_losses_kw,
    euclidean_distance_3d_m,
    validate_temperature_compatibility,
)

__all__ = [
    "CONSERVATION_TOLERANCE_KWH",
    "RejectedHeatBreakdown",
    "TemperatureCompatibilityResult",
    "calculate_charging_energy_kwh",
    "calculate_delivered_heat_kw",
    "calculate_discharging_energy_kwh",
    "calculate_gross_waste_heat_kw",
    "calculate_heat_recovery",
    "calculate_orc_effective_efficiency_pct",
    "calculate_orc_electricity_kwh",
    "calculate_orc_rejected_heat_kwh",
    "calculate_pipe_transfer",
    "calculate_recoverable_heat",
    "calculate_recoverable_heat_kw",
    "calculate_recovery_losses_kw",
    "calculate_rejected_heat_breakdown_kwh",
    "calculate_storage_losses_kwh",
    "calculate_transfer_losses_kw",
    "calculate_unallocated_recoverable_heat_kw",
    "calculate_unallocated_recoverable_heat_kwh",
    "calculate_unrecovered_heat_kw",
    "euclidean_distance_3d_m",
    "power_kw_to_energy_kwh",
    "run_simulation",
    "simulate_orc",
    "simulate_orc_detailed",
    "simulate_storage",
    "validate_temperature_compatibility",
    "verify_energy_balance",
]
