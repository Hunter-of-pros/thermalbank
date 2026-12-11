"""Energy conservation verification module (owned by Member 4)."""

from __future__ import annotations

from dataclasses import replace

from .contracts import EnergyBalanceData

CONSERVATION_TOLERANCE_KWH = 1e-3


def verify_energy_balance(balance: EnergyBalanceData) -> EnergyBalanceData:
    """Verify conservation residual is within CONSERVATION_TOLERANCE_KWH and no field is invalid."""
    non_negative_fields = (
        "total_waste_heat_kwh",
        "total_recoverable_heat_kwh",
        "unrecoverable_heat_kwh",
        "internal_reuse_kwh",
        "transferred_heat_sent_kwh",
        "transferred_heat_delivered_kwh",
        "transfer_losses_kwh",
        "storage_charged_kwh",
        "storage_discharged_kwh",
        "storage_losses_kwh",
        "orc_thermal_input_kwh",
        "electricity_generated_kwh",
        "orc_rejected_heat_kwh",
        "rejected_heat_kwh",
        "energy_savings_usd",
        "co2_avoided_kg",
    )
    for field_name in non_negative_fields:
        if getattr(balance, field_name) < -1e-9:
            raise ValueError(f"Negative energy balance field '{field_name}': {getattr(balance, field_name)}")

    if balance.electricity_generated_kwh + balance.orc_rejected_heat_kwh > balance.orc_thermal_input_kwh + CONSERVATION_TOLERANCE_KWH:
        raise ValueError("ORC output + rejected heat exceeds ORC thermal input.")

    if abs(
        balance.transferred_heat_sent_kwh
        - (balance.transferred_heat_delivered_kwh + balance.transfer_losses_kwh)
    ) > CONSERVATION_TOLERANCE_KWH:
        raise ValueError("Inter-factory transfer conservation violated (sent != delivered + loss).")

    expected_used = (
        balance.internal_reuse_kwh
        + balance.transferred_heat_sent_kwh
        + balance.storage_charged_kwh
        + balance.orc_thermal_input_kwh
        + balance.rejected_heat_kwh
    )
    residual = balance.total_recoverable_heat_kwh - expected_used
    is_balanced = abs(residual) <= CONSERVATION_TOLERANCE_KWH
    if not is_balanced:
        raise ValueError(
            f"Energy conservation violated: residual={residual:.6f} kWh "
            f"(tolerance={CONSERVATION_TOLERANCE_KWH} kWh)"
        )

    return replace(balance, conservation_residual_kwh=residual, is_balanced=True)
