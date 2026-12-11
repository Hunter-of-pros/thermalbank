"""Rejected heat accounting module (owned by Member 4).

Engineering assumptions:
- Primary rejected recoverable heat (`rejected_heat_kwh` in EnergyBalance) is strictly
  the recoverable heat left after internal reuse, inter-factory transfers sent, storage
  charging, and ORC thermal input.
- Downstream process losses (`transfer_losses_kwh`, `storage_losses_kwh`, `orc_rejected_heat_kwh`)
  and `unrecoverable_waste_heat_kwh` are tracked separately so no joule is ever counted twice.
"""

from __future__ import annotations

from dataclasses import dataclass

from .recovery import power_kw_to_energy_kwh


@dataclass(frozen=True)
class RejectedHeatBreakdown:
    """Complete, non-overlapping breakdown of all heat rejected to ambient."""

    primary_rejected_recoverable_kwh: float
    unrecoverable_waste_heat_kwh: float
    transfer_losses_kwh: float
    storage_losses_kwh: float
    orc_rejected_heat_kwh: float
    total_ambient_heat_rejection_kwh: float


def calculate_unallocated_recoverable_heat_kw(
    recoverable_power_kw: float,
    internal_reuse_kw: float,
    transferred_sent_kw: float,
    storage_charged_kw: float,
    orc_input_kw: float,
    tolerance_kw: float = 1e-6,
) -> float:
    """Return unallocated recoverable heat (kW) and forbid double-allocation."""
    allocated_kw = (
        max(0.0, internal_reuse_kw)
        + max(0.0, transferred_sent_kw)
        + max(0.0, storage_charged_kw)
        + max(0.0, orc_input_kw)
    )
    recoverable = max(0.0, recoverable_power_kw)
    if allocated_kw > recoverable + tolerance_kw:
        raise ValueError(
            f"Heat double-allocation detected: allocated={allocated_kw:.4f} kW "
            f"> recoverable={recoverable:.4f} kW"
        )
    return float(max(0.0, recoverable - allocated_kw))


def calculate_unallocated_recoverable_heat_kwh(
    recoverable_power_kw: float,
    internal_reuse_kw: float,
    transferred_sent_kw: float,
    storage_charged_kw: float,
    orc_input_kw: float,
    duration_hours: float,
) -> float:
    """Convert unallocated recoverable heat power (kW) into energy (kWh)."""
    rej_kw = calculate_unallocated_recoverable_heat_kw(
        recoverable_power_kw=recoverable_power_kw,
        internal_reuse_kw=internal_reuse_kw,
        transferred_sent_kw=transferred_sent_kw,
        storage_charged_kw=storage_charged_kw,
        orc_input_kw=orc_input_kw,
    )
    return power_kw_to_energy_kwh(rej_kw, duration_hours)


def calculate_rejected_heat_breakdown_kwh(
    unrecoverable_waste_heat_kwh: float,
    primary_rejected_recoverable_kwh: float,
    transfer_losses_kwh: float,
    storage_losses_kwh: float,
    orc_rejected_heat_kwh: float,
) -> RejectedHeatBreakdown:
    """Aggregate disjoint thermal rejection categories across the ecosystem boundary."""
    unrec = max(0.0, float(unrecoverable_waste_heat_kwh))
    primary = max(0.0, float(primary_rejected_recoverable_kwh))
    tr_loss = max(0.0, float(transfer_losses_kwh))
    st_loss = max(0.0, float(storage_losses_kwh))
    orc_rej = max(0.0, float(orc_rejected_heat_kwh))
    total = unrec + primary + tr_loss + st_loss + orc_rej

    return RejectedHeatBreakdown(
        primary_rejected_recoverable_kwh=primary,
        unrecoverable_waste_heat_kwh=unrec,
        transfer_losses_kwh=tr_loss,
        storage_losses_kwh=st_loss,
        orc_rejected_heat_kwh=orc_rej,
        total_ambient_heat_rejection_kwh=total,
    )
