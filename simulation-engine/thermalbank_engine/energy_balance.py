"""Energy conservation verification module (owned by Member 4)."""

from __future__ import annotations

from dataclasses import replace

from .contracts import EnergyBalanceData

CONSERVATION_TOLERANCE_KWH = 1e-3


def verify_energy_balance(
    balance: EnergyBalanceData,
    storage_delivered_to_factory_kwh: float | None = None,
    storage_discharge_pipe_losses_kwh: float | None = None,
) -> EnergyBalanceData:
    """Verify full ecosystem, TES, ORC, and pipeline conservation within CONSERVATION_TOLERANCE_KWH."""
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

    # 1. Gross waste heat partition: waste = recoverable + unrecoverable
    waste_residual = balance.total_waste_heat_kwh - (
        balance.total_recoverable_heat_kwh + balance.unrecoverable_heat_kwh
    )
    if abs(waste_residual) > CONSERVATION_TOLERANCE_KWH:
        raise ValueError(
            f"Waste heat conservation violated: waste={balance.total_waste_heat_kwh:.4f} "
            f"!= rec+unrec={balance.total_recoverable_heat_kwh + balance.unrecoverable_heat_kwh:.4f}"
        )

    # 2. Primary recoverable heat conservation: recoverable = sum of primary sinks + rejected
    expected_used = (
        balance.internal_reuse_kwh
        + balance.transferred_heat_sent_kwh
        + balance.storage_charged_kwh
        + balance.orc_thermal_input_kwh
        + balance.rejected_heat_kwh
    )
    residual = balance.total_recoverable_heat_kwh - expected_used
    if abs(residual) > CONSERVATION_TOLERANCE_KWH:
        raise ValueError(
            f"Energy conservation violated: residual={residual:.6f} kWh "
            f"(tolerance={CONSERVATION_TOLERANCE_KWH} kWh)"
        )

    # 3 & 5. Pipeline transfer conservation and storage discharge delivery balance
    if storage_delivered_to_factory_kwh is not None or storage_discharge_pipe_losses_kwh is not None:
        deliv = float(storage_delivered_to_factory_kwh or 0.0)
        dis_pipe_loss = float(storage_discharge_pipe_losses_kwh or 0.0)
        if deliv < -1e-9 or dis_pipe_loss < -1e-9:
            raise ValueError("Storage delivery and discharge pipe loss must be non-negative.")
        if abs(balance.storage_discharged_kwh - (deliv + dis_pipe_loss)) > CONSERVATION_TOLERANCE_KWH:
            raise ValueError(
                "Storage discharge conservation violated (discharged != factory_delivered + discharge_pipe_loss)."
            )
    else:
        inferred_dis_pipe_loss = balance.transfer_losses_kwh - (
            balance.transferred_heat_sent_kwh - balance.transferred_heat_delivered_kwh
        )
        if balance.storage_discharged_kwh <= CONSERVATION_TOLERANCE_KWH:
            dis_pipe_loss = 0.0
        elif -CONSERVATION_TOLERANCE_KWH <= inferred_dis_pipe_loss <= balance.storage_discharged_kwh + CONSERVATION_TOLERANCE_KWH:
            dis_pipe_loss = max(0.0, inferred_dis_pipe_loss)
        else:
            raise ValueError(
                "Storage discharge pipe loss exceeds discharged energy or transfer losses are negative."
            )

    primary_transfer_losses = balance.transfer_losses_kwh - dis_pipe_loss
    if abs(
        balance.transferred_heat_sent_kwh
        - (balance.transferred_heat_delivered_kwh + primary_transfer_losses)
    ) > CONSERVATION_TOLERANCE_KWH:
        raise ValueError("Pipeline transfer conservation violated (sent != delivered + transfer_loss).")

    # 4. Storage tank internal energy conservation: delta == charged - discharged - losses
    expected_storage_delta = (
        balance.storage_charged_kwh - balance.storage_discharged_kwh - balance.storage_losses_kwh
    )
    if abs(balance.storage_net_delta_kwh - expected_storage_delta) > CONSERVATION_TOLERANCE_KWH:
        raise ValueError(
            f"Storage tank conservation violated: delta={balance.storage_net_delta_kwh:.4f} "
            f"!= charged-discharged-losses={expected_storage_delta:.4f}"
        )

    # 6. ORC energy conservation: input == net electricity + ORC rejected heat
    if abs(
        balance.orc_thermal_input_kwh
        - (balance.electricity_generated_kwh + balance.orc_rejected_heat_kwh)
    ) > CONSERVATION_TOLERANCE_KWH:
        raise ValueError("ORC conservation violated (input != electricity + orc_rejected_heat).")

    return replace(balance, conservation_residual_kwh=residual, is_balanced=True)
