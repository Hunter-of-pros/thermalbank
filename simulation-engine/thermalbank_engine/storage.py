"""Thermal energy storage dynamics module (owned by Member 4).

Engineering assumptions:
- Storage state-of-charge (SoC) is strictly bounded to `[min_soc_pct, max_soc_pct]` of `capacity_kwh`.
- Charge and discharge rates are capped at `max_charge_power_kw` and `max_discharge_power_kw`.
- Standby heat losses follow compound hourly decay `1 - (1 - hourly_loss_pct / 100) ** dt_hours`.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from .contracts import StorageConfigurationData, StorageSimulationSummaryData


@dataclass(frozen=True)
class StorageStepOutcome:
    """Single-timestep storage state transition with exact energy accounting."""

    new_energy_kwh: float
    soc_pct: float
    accepted_charge_input_kwh: float
    delivered_discharge_kwh: float
    standby_loss_kwh: float
    conversion_loss_kwh: float
    total_loss_kwh: float


def calculate_storage_losses_kwh(
    current_energy_kwh: float,
    min_energy_kwh: float,
    hourly_loss_pct: float,
    dt_hours: float,
) -> float:
    """Calculate standby thermal energy loss (kWh) over dt_hours."""
    if dt_hours <= 0.0 or current_energy_kwh <= min_energy_kwh:
        return 0.0
    hourly_loss_frac = float(np.clip(hourly_loss_pct / 100.0, 0.0, 1.0))
    step_loss_frac = float(1.0 - (1.0 - hourly_loss_frac) ** dt_hours)
    raw_loss = max(0.0, current_energy_kwh) * step_loss_frac
    return float(min(raw_loss, max(0.0, current_energy_kwh - min_energy_kwh)))


def calculate_charging_energy_kwh(
    requested_charge_kw: float,
    dt_hours: float,
    current_energy_kwh: float,
    capacity_kwh: float,
    max_soc_pct: float,
    max_charge_power_kw: float,
    charge_efficiency_pct: float,
) -> tuple[float, float, float]:
    """Calculate (accepted_input_kwh, stored_energy_added_kwh, charging_loss_kwh)."""
    if dt_hours <= 0.0 or requested_charge_kw <= 0.0:
        return 0.0, 0.0, 0.0
    max_energy = max(0.0, capacity_kwh) * (float(np.clip(max_soc_pct, 0.0, 100.0)) / 100.0)
    eta_c = float(np.clip(charge_efficiency_pct / 100.0, 1e-4, 1.0))
    capped_kw = float(np.clip(requested_charge_kw, 0.0, max_charge_power_kw))
    headroom_kwh = max(0.0, max_energy - current_energy_kwh)
    accepted_input_kwh = float(min(capped_kw * dt_hours, headroom_kwh / eta_c))
    stored_added_kwh = accepted_input_kwh * eta_c
    charge_loss_kwh = accepted_input_kwh - stored_added_kwh
    return accepted_input_kwh, stored_added_kwh, charge_loss_kwh


def calculate_discharging_energy_kwh(
    requested_discharge_kw: float,
    dt_hours: float,
    current_energy_kwh: float,
    capacity_kwh: float,
    min_soc_pct: float,
    max_discharge_power_kw: float,
    discharge_efficiency_pct: float,
) -> tuple[float, float, float]:
    """Calculate (delivered_output_kwh, withdrawn_from_tank_kwh, discharging_loss_kwh)."""
    if dt_hours <= 0.0 or requested_discharge_kw <= 0.0:
        return 0.0, 0.0, 0.0
    min_energy = max(0.0, capacity_kwh) * (float(np.clip(min_soc_pct, 0.0, 100.0)) / 100.0)
    eta_d = float(np.clip(discharge_efficiency_pct / 100.0, 1e-4, 1.0))
    capped_kw = float(np.clip(requested_discharge_kw, 0.0, max_discharge_power_kw))
    dispatchable_kwh = max(0.0, current_energy_kwh - min_energy)
    withdrawn_kwh = float(min((capped_kw * dt_hours) / eta_d, dispatchable_kwh))
    delivered_kwh = withdrawn_kwh * eta_d
    discharge_loss_kwh = withdrawn_kwh - delivered_kwh
    return delivered_kwh, withdrawn_kwh, discharge_loss_kwh


def step_storage(
    storage_config: StorageConfigurationData,
    current_energy_kwh: float,
    dt_hours: float,
    requested_charge_kw: float,
    requested_discharge_kw: float,
) -> StorageStepOutcome:
    """Advance thermal storage by dt_hours within [min_soc_pct, max_soc_pct]."""
    cap = float(max(1e-6, storage_config.capacity_kwh))
    min_energy = cap * (storage_config.min_soc_pct / 100.0)
    max_energy = cap * (storage_config.max_soc_pct / 100.0)
    energy = float(np.clip(current_energy_kwh, min_energy, max_energy))
    dt = float(max(0.0, dt_hours))

    if dt == 0.0:
        return StorageStepOutcome(
            new_energy_kwh=energy,
            soc_pct=float(np.clip((energy / cap) * 100.0, 0.0, 100.0)),
            accepted_charge_input_kwh=0.0,
            delivered_discharge_kwh=0.0,
            standby_loss_kwh=0.0,
            conversion_loss_kwh=0.0,
            total_loss_kwh=0.0,
        )

    standby_loss_kwh = calculate_storage_losses_kwh(
        current_energy_kwh=energy,
        min_energy_kwh=min_energy,
        hourly_loss_pct=storage_config.hourly_loss_pct,
        dt_hours=dt,
    )
    energy_after_loss = energy - standby_loss_kwh

    accepted_charge_input_kwh, stored_added_kwh, charge_loss_kwh = calculate_charging_energy_kwh(
        requested_charge_kw=requested_charge_kw,
        dt_hours=dt,
        current_energy_kwh=energy_after_loss,
        capacity_kwh=cap,
        max_soc_pct=storage_config.max_soc_pct,
        max_charge_power_kw=storage_config.max_charge_power_kw,
        charge_efficiency_pct=storage_config.charge_efficiency_pct,
    )
    energy_after_charge = energy_after_loss + stored_added_kwh

    delivered_discharge_kwh, withdrawn_kwh, discharge_loss_kwh = calculate_discharging_energy_kwh(
        requested_discharge_kw=requested_discharge_kw,
        dt_hours=dt,
        current_energy_kwh=energy_after_charge,
        capacity_kwh=cap,
        min_soc_pct=storage_config.min_soc_pct,
        max_discharge_power_kw=storage_config.max_discharge_power_kw,
        discharge_efficiency_pct=storage_config.discharge_efficiency_pct,
    )
    new_energy = float(np.clip(energy_after_charge - withdrawn_kwh, min_energy, max_energy))

    conversion_loss_kwh = charge_loss_kwh + discharge_loss_kwh
    total_loss_kwh = standby_loss_kwh + conversion_loss_kwh
    soc_pct = float(np.clip((new_energy / cap) * 100.0, 0.0, 100.0))

    return StorageStepOutcome(
        new_energy_kwh=new_energy,
        soc_pct=soc_pct,
        accepted_charge_input_kwh=accepted_charge_input_kwh,
        delivered_discharge_kwh=delivered_discharge_kwh,
        standby_loss_kwh=standby_loss_kwh,
        conversion_loss_kwh=conversion_loss_kwh,
        total_loss_kwh=total_loss_kwh,
    )


def simulate_storage(
    storage_config: StorageConfigurationData,
    timestep_hours: float,
    charge_power_profile_kw: list[float],
    discharge_power_profile_kw: list[float],
) -> tuple[StorageSimulationSummaryData, list[float], list[float]]:
    """Simulate SoC, energy series, and losses within [min_soc_pct, max_soc_pct]."""
    if len(charge_power_profile_kw) != len(discharge_power_profile_kw):
        raise ValueError(
            "charge_power_profile_kw and discharge_power_profile_kw must have equal length."
        )
    if not charge_power_profile_kw:
        raise ValueError("Power profiles must contain at least one timestep.")

    cap = float(max(1e-6, storage_config.capacity_kwh))
    min_energy = cap * (storage_config.min_soc_pct / 100.0)
    max_energy = cap * (storage_config.max_soc_pct / 100.0)
    initial_energy = float(np.clip(storage_config.initial_energy_kwh, min_energy, max_energy))

    current_energy = initial_energy
    total_charged = 0.0
    total_discharged = 0.0
    total_losses = 0.0
    soc_series_pct: list[float] = []
    energy_series_kwh: list[float] = []

    charge_arr = np.asarray(charge_power_profile_kw, dtype=np.float64)
    discharge_arr = np.asarray(discharge_power_profile_kw, dtype=np.float64)

    for charge_kw, discharge_kw in zip(charge_arr, discharge_arr):
        outcome = step_storage(
            storage_config=storage_config,
            current_energy_kwh=current_energy,
            dt_hours=timestep_hours,
            requested_charge_kw=float(charge_kw),
            requested_discharge_kw=float(discharge_kw),
        )
        current_energy = outcome.new_energy_kwh
        total_charged += outcome.accepted_charge_input_kwh
        total_discharged += outcome.delivered_discharge_kwh
        total_losses += outcome.total_loss_kwh
        soc_series_pct.append(outcome.soc_pct)
        energy_series_kwh.append(current_energy)

    summary = StorageSimulationSummaryData(
        storage_id=storage_config.id,
        initial_energy_kwh=initial_energy,
        final_energy_kwh=current_energy,
        fill_pct=soc_series_pct[-1],
        total_charged_kwh=total_charged,
        total_discharged_kwh=total_discharged,
        total_losses_kwh=total_losses,
    )
    return summary, soc_series_pct, energy_series_kwh
