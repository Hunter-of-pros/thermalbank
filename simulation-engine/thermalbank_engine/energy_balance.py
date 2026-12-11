"""Energy conservation verification module (owned by Member 4)."""

from .contracts import EnergyBalanceData

CONSERVATION_TOLERANCE_KWH = 1e-3


def verify_energy_balance(balance: EnergyBalanceData) -> EnergyBalanceData:
    """Verify conservation residual is within CONSERVATION_TOLERANCE_KWH."""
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
    return balance
