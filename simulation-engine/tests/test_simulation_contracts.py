"""Contract and energy-conservation tests for simulation-engine (Member 4)."""

import inspect
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from thermalbank_engine import run_simulation
from thermalbank_engine.contracts import EnergyBalanceData
from thermalbank_engine.energy_balance import verify_energy_balance


class TestSimulationContracts(unittest.TestCase):
    def test_run_simulation_signature(self) -> None:
        params = inspect.signature(run_simulation).parameters
        self.assertIn("request", params)

    def test_energy_balance_conservation_check(self) -> None:
        balanced = EnergyBalanceData(
            total_waste_heat_kwh=10000.0,
            total_recoverable_heat_kwh=7000.0,
            unrecoverable_heat_kwh=3000.0,
            internal_reuse_kwh=1500.0,
            transferred_heat_sent_kwh=2500.0,
            transferred_heat_delivered_kwh=2400.0,
            transfer_losses_kwh=100.0,
            storage_charged_kwh=1500.0,
            storage_discharged_kwh=0.0,
            storage_losses_kwh=50.0,
            storage_net_delta_kwh=1450.0,
            orc_thermal_input_kwh=1000.0,
            electricity_generated_kwh=180.0,
            orc_rejected_heat_kwh=820.0,
            rejected_heat_kwh=500.0,
            conservation_residual_kwh=0.0,
            is_balanced=True,
            energy_savings_usd=300.0,
            co2_avoided_kg=950.0,
        )
        self.assertTrue(verify_energy_balance(balanced).is_balanced)

        unbalanced = EnergyBalanceData(
            total_waste_heat_kwh=10000.0,
            total_recoverable_heat_kwh=7000.0,
            unrecoverable_heat_kwh=3000.0,
            internal_reuse_kwh=3000.0,
            transferred_heat_sent_kwh=3000.0,
            transferred_heat_delivered_kwh=2900.0,
            transfer_losses_kwh=100.0,
            storage_charged_kwh=2000.0,
            storage_discharged_kwh=0.0,
            storage_losses_kwh=50.0,
            storage_net_delta_kwh=1950.0,
            orc_thermal_input_kwh=1000.0,
            electricity_generated_kwh=180.0,
            orc_rejected_heat_kwh=820.0,
            rejected_heat_kwh=0.0,
            conservation_residual_kwh=-2000.0,
            is_balanced=False,
            energy_savings_usd=0.0,
            co2_avoided_kg=0.0,
        )
        with self.assertRaisesRegex(ValueError, "Energy conservation violated"):
            verify_energy_balance(unbalanced)


if __name__ == "__main__":
    unittest.main()
