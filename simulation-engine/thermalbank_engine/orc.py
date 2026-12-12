"""ORC electricity generation module (owned by Member 4).

Engineering assumptions:
- ORC unit only generates when enabled, `thermal_input_kw >= min_thermal_input_kw`,
  and `source_temp_c >= min_input_temp_c`.
- Thermal input converted to electricity is capped at `max_thermal_input_kw`; excess
  thermal input bypasses the turbine and becomes part of `rejected_heat_kwh`.
- Effective gross efficiency never exceeds the configured `electrical_efficiency_pct`
  (temperature derating and part-load multipliers are bounded to <= 1.0).
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from .contracts import ORCConfigurationData, ORCSimulationSummaryData
from .recovery import power_kw_to_energy_kwh


@dataclass(frozen=True)
class ORCDetailedOutcome:
    """Detailed ORC cycle outputs including gross generation and parasitic losses."""

    summary: ORCSimulationSummaryData
    gross_electricity_kwh: float
    parasitic_loss_kwh: float


def calculate_orc_effective_efficiency_pct(
    orc_config: ORCConfigurationData,
    thermal_input_kw: float,
    source_temp_c: float,
    ambient_temp_c: float,
    use_carnot_derating: bool = True,
) -> float:
    """Compute effective gross electrical efficiency (%), bounded by configured efficiency."""
    t_src_k = source_temp_c + 273.15
    t_nom_k = orc_config.nominal_input_temp_c + 273.15
    t_amb_k = ambient_temp_c + 273.15

    if (
        not orc_config.is_enabled
        or thermal_input_kw < orc_config.min_thermal_input_kw
        or source_temp_c < orc_config.min_input_temp_c
        or t_src_k <= t_amb_k
    ):
        return 0.0

    configured_eff_pct = float(np.clip(orc_config.electrical_efficiency_pct, 0.0, 45.0))
    if not use_carnot_derating:
        return configured_eff_pct

    carnot_actual = max(0.0, 1.0 - (t_amb_k / t_src_k))
    carnot_nominal = max(1e-6, 1.0 - ((25.0 + 273.15) / max(t_nom_k, 299.15)))
    # Physically bounded [0.0, 1.0]: zero temperature gradient => zero Carnot factor => zero output
    temp_factor = float(np.clip(carnot_actual / carnot_nominal, 0.0, 1.0))

    active_kw = float(min(max(0.0, thermal_input_kw), orc_config.max_thermal_input_kw))
    load_ratio = float(np.clip(active_kw / max(1e-6, orc_config.max_thermal_input_kw), 0.0, 1.0))
    part_load_factor = float(np.clip(0.85 + 0.15 * load_ratio, 0.75, 1.0))

    return float(np.clip(configured_eff_pct * temp_factor * part_load_factor, 0.0, configured_eff_pct))


def calculate_orc_electricity_kwh(
    thermal_input_kw: float,
    duration_hours: float,
    orc_config: ORCConfigurationData,
    source_temp_c: float,
    ambient_temp_c: float,
    use_carnot_derating: bool = True,
) -> tuple[float, float, float]:
    """Calculate (gross_electricity_kwh, parasitic_loss_kwh, net_electricity_kwh)."""
    eff_pct = calculate_orc_effective_efficiency_pct(
        orc_config=orc_config,
        thermal_input_kw=thermal_input_kw,
        source_temp_c=source_temp_c,
        ambient_temp_c=ambient_temp_c,
        use_carnot_derating=use_carnot_derating,
    )
    if eff_pct <= 0.0 or duration_hours <= 0.0:
        return 0.0, 0.0, 0.0

    active_input_kw = float(min(max(0.0, thermal_input_kw), orc_config.max_thermal_input_kw))
    active_input_kwh = power_kw_to_energy_kwh(active_input_kw, duration_hours)
    gross_kwh = active_input_kwh * (eff_pct / 100.0)
    parasitic_frac = float(np.clip(orc_config.parasitic_load_pct / 100.0, 0.0, 0.30))
    parasitic_kwh = gross_kwh * parasitic_frac
    net_kwh = max(0.0, gross_kwh - parasitic_kwh)
    return gross_kwh, parasitic_kwh, net_kwh


def calculate_orc_rejected_heat_kwh(
    total_thermal_input_kwh: float,
    net_electricity_kwh: float,
) -> float:
    """Calculate heat rejected by the ORC condenser and parasitic/bypass streams."""
    return float(max(0.0, total_thermal_input_kwh - max(0.0, net_electricity_kwh)))


def simulate_orc_detailed(
    orc_config: ORCConfigurationData,
    thermal_input_kw: float,
    source_temp_c: float,
    duration_hours: float,
    ambient_temp_c: float,
) -> ORCDetailedOutcome:
    """Calculate ORC gross/net electricity, parasitic load, and condenser rejected heat."""
    input_kw = float(max(0.0, thermal_input_kw))
    total_input_kwh = power_kw_to_energy_kwh(input_kw, duration_hours)

    if not orc_config.is_enabled:
        return ORCDetailedOutcome(
            summary=ORCSimulationSummaryData(
                orc_id=orc_config.id,
                operating_status="offline",
                thermal_input_kwh=total_input_kwh,
                net_electricity_kwh=0.0,
                rejected_heat_kwh=total_input_kwh,
                average_efficiency_pct=0.0,
            ),
            gross_electricity_kwh=0.0,
            parasitic_loss_kwh=0.0,
        )

    t_src_k = source_temp_c + 273.15
    t_amb_k = ambient_temp_c + 273.15
    if (
        input_kw <= 1e-6
        or input_kw < orc_config.min_thermal_input_kw
        or source_temp_c < orc_config.min_input_temp_c
        or t_src_k <= t_amb_k
    ):
        return ORCDetailedOutcome(
            summary=ORCSimulationSummaryData(
                orc_id=orc_config.id,
                operating_status="standby",
                thermal_input_kwh=total_input_kwh,
                net_electricity_kwh=0.0,
                rejected_heat_kwh=total_input_kwh,
                average_efficiency_pct=0.0,
            ),
            gross_electricity_kwh=0.0,
            parasitic_loss_kwh=0.0,
        )

    is_overloaded = input_kw > orc_config.max_thermal_input_kw
    gross_electricity_kwh, parasitic_loss_kwh, net_electricity_kwh = calculate_orc_electricity_kwh(
        thermal_input_kw=input_kw,
        duration_hours=duration_hours,
        orc_config=orc_config,
        source_temp_c=source_temp_c,
        ambient_temp_c=ambient_temp_c,
        use_carnot_derating=True,
    )
    rejected_heat_kwh = calculate_orc_rejected_heat_kwh(total_input_kwh, net_electricity_kwh)
    avg_eff_pct = (
        float(np.clip((net_electricity_kwh / total_input_kwh) * 100.0, 0.0, 45.0))
        if total_input_kwh > 0.0
        else 0.0
    )

    return ORCDetailedOutcome(
        summary=ORCSimulationSummaryData(
            orc_id=orc_config.id,
            operating_status="overloaded" if is_overloaded else "generating",
            thermal_input_kwh=total_input_kwh,
            net_electricity_kwh=net_electricity_kwh,
            rejected_heat_kwh=rejected_heat_kwh,
            average_efficiency_pct=avg_eff_pct,
        ),
        gross_electricity_kwh=gross_electricity_kwh,
        parasitic_loss_kwh=parasitic_loss_kwh,
    )


def simulate_orc(
    orc_config: ORCConfigurationData,
    thermal_input_kw: float,
    source_temp_c: float,
    duration_hours: float,
    ambient_temp_c: float,
) -> ORCSimulationSummaryData:
    """Calculate ORC electrical output and condenser rejected heat."""
    return simulate_orc_detailed(
        orc_config=orc_config,
        thermal_input_kw=thermal_input_kw,
        source_temp_c=source_temp_c,
        duration_hours=duration_hours,
        ambient_temp_c=ambient_temp_c,
    ).summary
