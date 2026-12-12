"""Inter-factory heat transfer and pipeline loss module (owned by Member 4).

Engineering assumptions:
- Pipeline thermal losses scale linearly with distance via `pipe_loss_per_100m_pct`,
  combined multiplicatively with an optional heat-exchanger/network `transfer_efficiency_pct`.
- Temperature compatibility requires `delivery_temp_c - min_temp_approach_c >= required_temp_c`.
  If a process specifies `max_temperature_c` and the supply exceeds it, heat exchanger bypass
  tempering is assumed feasible while warning in the compatibility note.
"""

from __future__ import annotations

from dataclasses import dataclass
from uuid import uuid4

import numpy as np

from .contracts import CoordinatesData, HeatDemandData, HeatSourceData, HeatTransferData
from .recovery import power_kw_to_energy_kwh


@dataclass(frozen=True)
class TemperatureCompatibilityResult:
    """Result of checking thermodynamic temperature feasibility for heat transfer."""

    is_compatible: bool
    supply_temp_c: float
    delivery_temp_c: float
    required_temp_c: float
    temp_margin_c: float
    reason: str


def euclidean_distance_3d_m(a: CoordinatesData, b: CoordinatesData) -> float:
    """Compute Euclidean 3D distance in meters between two site coordinates."""
    vec_a = np.array([a.x_m, a.y_m, a.z_m], dtype=np.float64)
    vec_b = np.array([b.x_m, b.y_m, b.z_m], dtype=np.float64)
    return float(np.linalg.norm(vec_b - vec_a))


def compute_pipe_loss_fraction(
    distance_m: float,
    pipe_loss_per_100m_pct: float,
    transfer_efficiency_pct: float = 100.0,
) -> float:
    """Compute combined fractional thermal loss along pipe and transfer HX, in [0, 0.95]."""
    dist = max(0.0, float(distance_m))
    loss_per_100m = max(0.0, float(pipe_loss_per_100m_pct))
    pipe_loss_frac = float(np.clip((dist / 100.0) * (loss_per_100m / 100.0), 0.0, 0.95))
    hx_eff = float(np.clip(transfer_efficiency_pct / 100.0, 0.05, 1.0))
    net_transmission = (1.0 - pipe_loss_frac) * hx_eff
    return float(np.clip(1.0 - net_transmission, 0.0, 0.95))


def compute_delivery_temperature_c(
    supply_temp_c: float,
    ambient_temp_c: float,
    loss_fraction: float,
) -> float:
    """Estimate fluid delivery temperature after pipeline thermal loss."""
    delta_ambient = max(0.0, supply_temp_c - ambient_temp_c)
    return float(supply_temp_c - delta_ambient * (loss_fraction * 0.5))


def validate_temperature_compatibility(
    supply_temp_c: float,
    required_temp_c: float,
    min_temp_approach_c: float,
    delivery_temp_c: float | None = None,
    max_temperature_c: float | None = None,
) -> TemperatureCompatibilityResult:
    """Validate whether source/delivery temperature meets demand pinch approach."""
    effective_temp_c = supply_temp_c if delivery_temp_c is None else delivery_temp_c
    temp_margin_c = effective_temp_c - min_temp_approach_c - required_temp_c

    if temp_margin_c < 0.0:
        return TemperatureCompatibilityResult(
            is_compatible=False,
            supply_temp_c=supply_temp_c,
            delivery_temp_c=effective_temp_c,
            required_temp_c=required_temp_c,
            temp_margin_c=temp_margin_c,
            reason=(
                f"Delivery temp {effective_temp_c:.1f}C minus approach {min_temp_approach_c:.1f}C "
                f"is below required {required_temp_c:.1f}C."
            ),
        )

    if max_temperature_c is not None and effective_temp_c > max_temperature_c:
        return TemperatureCompatibilityResult(
            is_compatible=True,
            supply_temp_c=supply_temp_c,
            delivery_temp_c=effective_temp_c,
            required_temp_c=required_temp_c,
            temp_margin_c=temp_margin_c,
            reason="Compatible with secondary-loop heat exchanger tempering.",
        )

    return TemperatureCompatibilityResult(
        is_compatible=True,
        supply_temp_c=supply_temp_c,
        delivery_temp_c=effective_temp_c,
        required_temp_c=required_temp_c,
        temp_margin_c=temp_margin_c,
        reason="Thermodynamically compatible.",
    )


def calculate_transfer_losses_kw(
    sent_power_kw: float,
    distance_m: float,
    pipe_loss_per_100m_pct: float,
    transfer_efficiency_pct: float = 100.0,
) -> float:
    """Calculate thermal power (kW) lost during inter-factory pipeline transfer."""
    sent = float(max(0.0, sent_power_kw))
    loss_fraction = compute_pipe_loss_fraction(distance_m, pipe_loss_per_100m_pct, transfer_efficiency_pct)
    return sent * loss_fraction


def calculate_delivered_heat_kw(
    sent_power_kw: float,
    distance_m: float,
    pipe_loss_per_100m_pct: float,
    transfer_efficiency_pct: float = 100.0,
) -> float:
    """Calculate useful thermal power (kW) delivered to the destination factory."""
    sent = float(max(0.0, sent_power_kw))
    loss_kw = calculate_transfer_losses_kw(
        sent_power_kw=sent,
        distance_m=distance_m,
        pipe_loss_per_100m_pct=pipe_loss_per_100m_pct,
        transfer_efficiency_pct=transfer_efficiency_pct,
    )
    return max(0.0, sent - loss_kw)


def calculate_pipe_transfer(
    source: HeatSourceData,
    demand: HeatDemandData,
    distance_m: float,
    pipe_loss_per_100m_pct: float,
    min_temp_approach_c: float,
    allocated_power_kw: float,
    duration_hours: float,
    ambient_temp_c: float = 25.0,
    transfer_efficiency_pct: float = 100.0,
) -> HeatTransferData:
    """Compute delivered power/energy, pipe losses, and temperature compatibility status."""
    sent_power_kw = float(max(0.0, allocated_power_kw))
    dist = float(max(0.0, distance_m))

    loss_fraction = compute_pipe_loss_fraction(dist, pipe_loss_per_100m_pct, transfer_efficiency_pct)
    pipe_loss_kw = calculate_transfer_losses_kw(
        sent_power_kw=sent_power_kw,
        distance_m=dist,
        pipe_loss_per_100m_pct=pipe_loss_per_100m_pct,
        transfer_efficiency_pct=transfer_efficiency_pct,
    )
    delivered_power_kw = max(0.0, sent_power_kw - pipe_loss_kw)

    supply_temp_c = float(source.temperature_c)
    delivery_temp_c = compute_delivery_temperature_c(supply_temp_c, ambient_temp_c, loss_fraction)
    temp_check = validate_temperature_compatibility(
        supply_temp_c=supply_temp_c,
        required_temp_c=demand.required_temperature_c,
        min_temp_approach_c=min_temp_approach_c,
        delivery_temp_c=delivery_temp_c,
        max_temperature_c=demand.max_temperature_c,
    )

    if sent_power_kw <= 1e-6:
        status = "idle"
    elif loss_fraction > 0.10 or not temp_check.is_compatible:
        status = "degraded"
    else:
        status = "active"

    return HeatTransferData(
        id=uuid4(),
        source_factory_id=source.factory_id,
        destination_factory_id=demand.factory_id,
        source_id=source.id,
        demand_id=demand.id,
        sent_power_kw=sent_power_kw,
        delivered_power_kw=delivered_power_kw,
        pipe_loss_kw=pipe_loss_kw,
        sent_energy_kwh=power_kw_to_energy_kwh(sent_power_kw, duration_hours),
        delivered_energy_kwh=power_kw_to_energy_kwh(delivered_power_kw, duration_hours),
        pipe_loss_kwh=power_kw_to_energy_kwh(pipe_loss_kw, duration_hours),
        distance_m=dist,
        supply_temp_c=supply_temp_c,
        delivery_temp_c=delivery_temp_c,
        status=status,
    )
