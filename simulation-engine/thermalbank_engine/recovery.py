"""Heat recovery calculation module (owned by Member 4).

Engineering assumptions:
- Power (kW) and energy (kWh) are kept strictly separate; energy = power * duration_hours.
- Not all generated waste heat is recoverable: sources are bounded by their
  configured `recoverable_power_kw`, `availability_factor`, factory operating schedule,
  minimum recoverable temperature, and optional heat-exchanger recovery efficiency.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from .contracts import HeatSourceData, OperatingScheduleData


@dataclass(frozen=True)
class HeatRecoveryOutcome:
    """Complete heat recovery accounting for a source over a duration (kW and kWh)."""

    gross_waste_heat_kw: float
    gross_waste_heat_kwh: float
    recoverable_heat_kw: float
    recoverable_heat_kwh: float
    recovery_losses_kw: float
    recovery_losses_kwh: float
    unrecovered_heat_kw: float
    unrecovered_heat_kwh: float


def power_kw_to_energy_kwh(power_kw: float, duration_hours: float) -> float:
    """Convert thermal power (kW) to thermal energy (kWh) over duration_hours."""
    if duration_hours < 0.0:
        raise ValueError("duration_hours must be non-negative.")
    return float(max(0.0, power_kw) * duration_hours)


def is_factory_operating(
    schedule: OperatingScheduleData,
    hour_of_day: int,
    day_of_week: int | None = None,
) -> bool:
    """Return True when the factory operates during the given hour (0..23) and optional day (0..6)."""
    active_days = max(0, min(7, int(schedule.days_per_week)))
    if active_days == 0:
        return False
    if day_of_week is not None and (day_of_week % 7) >= active_days:
        return False

    hour = hour_of_day % 24
    start = schedule.start_hour % 24
    end = schedule.end_hour
    if start == 0 and end == 24:
        return True
    if end > start:
        return start <= hour < end
    return hour >= start or hour < (end % 24)


def calculate_gross_waste_heat_kw(
    source: HeatSourceData,
    schedule_capacity_factor: float = 1.0,
) -> float:
    """Compute gross waste thermal power (kW) emitted by an active source."""
    if not source.is_active or schedule_capacity_factor <= 0.0:
        return 0.0
    cf = float(np.clip(schedule_capacity_factor, 0.0, 1.0))
    avail = float(np.clip(source.availability_factor, 0.0, 1.0))
    return float(max(0.0, source.thermal_power_kw)) * avail * cf


def calculate_recoverable_heat_kw(
    source: HeatSourceData,
    ambient_temp_c: float,
    schedule_capacity_factor: float = 1.0,
    recovery_efficiency_pct: float | None = None,
) -> float:
    """Compute physically recoverable thermal power (kW) bounded by source limits.

    If `recovery_efficiency_pct` is None, the contract ceiling `source.recoverable_power_kw`
    (never exceeding `source.thermal_power_kw`) is used. If `recovery_efficiency_pct` is
    provided, recovery is bounded by `min(source.recoverable_power_kw, gross * eta_rec)`.
    """
    gross_kw = calculate_gross_waste_heat_kw(source, schedule_capacity_factor)
    if gross_kw <= 0.0:
        return 0.0

    if source.temperature_c <= ambient_temp_c or source.temperature_c <= source.min_recoverable_temp_c:
        return 0.0

    effective_floor_c = max(source.min_recoverable_temp_c, ambient_temp_c)
    nominal_span_c = max(1e-6, source.temperature_c - source.min_recoverable_temp_c)
    available_span_c = max(0.0, source.temperature_c - effective_floor_c)
    temp_derating = float(np.clip(available_span_c / nominal_span_c, 0.0, 1.0))

    cf = float(np.clip(schedule_capacity_factor, 0.0, 1.0))
    avail = float(np.clip(source.availability_factor, 0.0, 1.0))
    contract_ceiling_kw = float(np.clip(source.recoverable_power_kw, 0.0, source.thermal_power_kw)) * avail * cf

    if recovery_efficiency_pct is not None:
        eta_rec = float(np.clip(recovery_efficiency_pct / 100.0, 0.0, 1.0))
        efficiency_ceiling_kw = gross_kw * eta_rec
        base_recoverable_kw = min(contract_ceiling_kw, efficiency_ceiling_kw)
    else:
        base_recoverable_kw = contract_ceiling_kw

    return base_recoverable_kw * temp_derating


def calculate_recovery_losses_kw(
    gross_waste_heat_kw: float,
    recoverable_heat_kw: float,
    recovery_hx_loss_fraction: float | None = None,
) -> float:
    """Calculate heat recovery exchanger/capture losses (kW).

    If `recovery_hx_loss_fraction` is provided, computes the capture HX loss portion of
    `gross_waste_heat_kw` bounded by `(gross_waste_heat_kw - recoverable_heat_kw)`.
    Otherwise returns `max(0.0, gross_waste_heat_kw - recoverable_heat_kw)`.
    """
    unrecovered = max(0.0, gross_waste_heat_kw - recoverable_heat_kw)
    if recovery_hx_loss_fraction is None:
        return unrecovered
    frac = float(np.clip(recovery_hx_loss_fraction, 0.0, 1.0))
    return float(min(unrecovered, max(0.0, gross_waste_heat_kw) * frac))


def calculate_unrecovered_heat_kw(
    gross_waste_heat_kw: float,
    recoverable_heat_kw: float,
) -> float:
    """Calculate total waste heat (kW) that cannot be recovered from the source."""
    return float(max(0.0, gross_waste_heat_kw - recoverable_heat_kw))


def calculate_heat_recovery(
    source: HeatSourceData,
    ambient_temp_c: float,
    duration_hours: float,
    schedule_capacity_factor: float = 1.0,
    recovery_efficiency_pct: float | None = None,
) -> HeatRecoveryOutcome:
    """Compute complete heat recovery power (kW) and energy (kWh) breakdown."""
    gross_kw = calculate_gross_waste_heat_kw(source, schedule_capacity_factor)
    recoverable_kw = calculate_recoverable_heat_kw(
        source=source,
        ambient_temp_c=ambient_temp_c,
        schedule_capacity_factor=schedule_capacity_factor,
        recovery_efficiency_pct=recovery_efficiency_pct,
    )
    unrecovered_kw = calculate_unrecovered_heat_kw(gross_kw, recoverable_kw)
    recovery_losses_kw = calculate_recovery_losses_kw(gross_kw, recoverable_kw)

    return HeatRecoveryOutcome(
        gross_waste_heat_kw=gross_kw,
        gross_waste_heat_kwh=power_kw_to_energy_kwh(gross_kw, duration_hours),
        recoverable_heat_kw=recoverable_kw,
        recoverable_heat_kwh=power_kw_to_energy_kwh(recoverable_kw, duration_hours),
        recovery_losses_kw=recovery_losses_kw,
        recovery_losses_kwh=power_kw_to_energy_kwh(recovery_losses_kw, duration_hours),
        unrecovered_heat_kw=unrecovered_kw,
        unrecovered_heat_kwh=power_kw_to_energy_kwh(unrecovered_kw, duration_hours),
    )


def calculate_recovery_breakdown_kw(
    source: HeatSourceData,
    ambient_temp_c: float,
    schedule_capacity_factor: float = 1.0,
    recovery_efficiency_pct: float | None = None,
) -> tuple[float, float, float]:
    """Return (gross_waste_heat_kw, recoverable_heat_kw, unrecovered_loss_kw)."""
    gross_kw = calculate_gross_waste_heat_kw(source, schedule_capacity_factor)
    recoverable_kw = calculate_recoverable_heat_kw(
        source=source,
        ambient_temp_c=ambient_temp_c,
        schedule_capacity_factor=schedule_capacity_factor,
        recovery_efficiency_pct=recovery_efficiency_pct,
    )
    unrecovered_kw = calculate_unrecovered_heat_kw(gross_kw, recoverable_kw)
    return gross_kw, recoverable_kw, unrecovered_kw


# Contract alias per shared/contracts/simulation-contract.md
calculate_recoverable_heat = calculate_recoverable_heat_kw
