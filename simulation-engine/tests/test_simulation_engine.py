"""Comprehensive unit and integration tests for thermalbank_engine (Member 4).

Compatible with both `python3 -m unittest` and `pytest`.
"""

from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path
from uuid import UUID, uuid4

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "simulation-engine"))

from thermalbank_engine import (
    calculate_charging_energy_kwh,
    calculate_delivered_heat_kw,
    calculate_discharging_energy_kwh,
    calculate_heat_recovery,
    calculate_orc_effective_efficiency_pct,
    calculate_orc_electricity_kwh,
    calculate_orc_rejected_heat_kwh,
    calculate_pipe_transfer,
    calculate_recoverable_heat_kw,
    calculate_recovery_losses_kw,
    calculate_rejected_heat_breakdown_kwh,
    calculate_storage_losses_kwh,
    calculate_transfer_losses_kw,
    calculate_unallocated_recoverable_heat_kw,
    calculate_unrecovered_heat_kw,
    euclidean_distance_3d_m,
    power_kw_to_energy_kwh,
    run_simulation,
    simulate_orc,
    simulate_orc_detailed,
    simulate_storage,
    validate_temperature_compatibility,
    verify_energy_balance,
)
from thermalbank_engine.contracts import (
    CoordinatesData,
    EnergyBalanceData,
    FactoryData,
    HeatAllocationData,
    HeatDemandData,
    HeatSourceData,
    ORCConfigurationData,
    OperatingScheduleData,
    SimulationEngineInput,
    SimulationSettingsData,
    StorageConfigurationData,
)
from thermalbank_engine.energy_balance import CONSERVATION_TOLERANCE_KWH
from thermalbank_engine.recovery import calculate_recovery_breakdown_kw, is_factory_operating


def _load_sample_input() -> SimulationEngineInput:
    raw = json.loads((ROOT / "shared" / "sample-data" / "industrial-park.json").read_text())

    factories = [
        FactoryData(
            id=UUID(f["id"]),
            name=f["name"],
            factory_type=f["factory_type"],
            role=f["role"],
            coordinates=CoordinatesData(**f["coordinates"]),
            operating_schedule=OperatingScheduleData(**f["operating_schedule"]),
            is_active=f["is_active"],
        )
        for f in raw["factories"]
    ]
    sources = [
        HeatSourceData(
            id=UUID(s["id"]),
            factory_id=UUID(s["factory_id"]),
            name=s["name"],
            source_type=s["source_type"],
            thermal_power_kw=s["thermal_power_kw"],
            recoverable_power_kw=s["recoverable_power_kw"],
            temperature_c=s["temperature_c"],
            min_recoverable_temp_c=s["min_recoverable_temp_c"],
            availability_factor=s["availability_factor"],
            is_active=s["is_active"],
        )
        for s in raw["heat_sources"]
    ]
    demands = [
        HeatDemandData(
            id=UUID(d["id"]),
            factory_id=UUID(d["factory_id"]),
            name=d["name"],
            process_type=d["process_type"],
            required_power_kw=d["required_power_kw"],
            required_temperature_c=d["required_temperature_c"],
            max_temperature_c=d.get("max_temperature_c"),
            priority=d["priority"],
            flexible=d["flexible"],
            is_active=d["is_active"],
        )
        for d in raw["heat_demands"]
    ]
    st = raw["storage_configuration"]
    storage_cfg = StorageConfigurationData(
        id=UUID(st["id"]),
        name=st["name"],
        medium=st["medium"],
        capacity_kwh=st["capacity_kwh"],
        initial_energy_kwh=st["initial_energy_kwh"],
        min_soc_pct=st["min_soc_pct"],
        max_soc_pct=st["max_soc_pct"],
        max_charge_power_kw=st["max_charge_power_kw"],
        max_discharge_power_kw=st["max_discharge_power_kw"],
        charge_efficiency_pct=st["charge_efficiency_pct"],
        discharge_efficiency_pct=st["discharge_efficiency_pct"],
        hourly_loss_pct=st["hourly_loss_pct"],
        operating_temp_c=st["operating_temp_c"],
        coordinates=CoordinatesData(**st["coordinates"]),
    )
    oc = raw["orc_configuration"]
    orc_cfg = ORCConfigurationData(
        id=UUID(oc["id"]),
        name=oc["name"],
        working_fluid=oc["working_fluid"],
        min_input_temp_c=oc["min_input_temp_c"],
        nominal_input_temp_c=oc["nominal_input_temp_c"],
        min_thermal_input_kw=oc["min_thermal_input_kw"],
        max_thermal_input_kw=oc["max_thermal_input_kw"],
        electrical_efficiency_pct=oc["electrical_efficiency_pct"],
        parasitic_load_pct=oc["parasitic_load_pct"],
        is_enabled=oc["is_enabled"],
        coordinates=CoordinatesData(**oc["coordinates"]),
    )
    req = raw["default_simulation_request"]
    return SimulationEngineInput(
        simulation_id=uuid4(),
        scenario_name=req["scenario_name"],
        factories=factories,
        heat_sources=sources,
        heat_demands=demands,
        storage_config=storage_cfg,
        orc_config=orc_cfg,
        settings=SimulationSettingsData(**req["settings"]),
        ai_allocations=None,
        include_visualization=True,
    )


class TestRecoveryAndTransfer(unittest.TestCase):
    def setUp(self) -> None:
        self.src = HeatSourceData(
            id=uuid4(),
            factory_id=uuid4(),
            name="Kiln Exhaust",
            source_type="kiln_exhaust",
            thermal_power_kw=4000.0,
            recoverable_power_kw=3000.0,
            temperature_c=340.0,
            min_recoverable_temp_c=140.0,
            availability_factor=0.90,
            is_active=True,
        )
        self.dem = HeatDemandData(
            id=uuid4(),
            factory_id=uuid4(),
            name="Dyeing Vat",
            process_type="dyeing",
            required_power_kw=1500.0,
            required_temperature_c=130.0,
        )

    def test_recoverable_heat_and_recovery_losses(self) -> None:
        gross, recoverable, loss = calculate_recovery_breakdown_kw(self.src, ambient_temp_c=25.0, schedule_capacity_factor=0.8)
        self.assertAlmostEqual(gross, 4000.0 * 0.90 * 0.8)
        self.assertAlmostEqual(recoverable, 3000.0 * 0.90 * 0.8)
        self.assertAlmostEqual(gross, recoverable + loss)
        self.assertGreater(loss, 0.0)

    def test_ambient_exceeding_min_recoverable_derates_heat(self) -> None:
        normal = calculate_recoverable_heat_kw(self.src, ambient_temp_c=25.0)
        hot_ambient = calculate_recoverable_heat_kw(self.src, ambient_temp_c=240.0)
        self.assertLess(hot_ambient, normal)
        self.assertEqual(calculate_recoverable_heat_kw(self.src, ambient_temp_c=350.0), 0.0)

    def test_operating_schedule_hours(self) -> None:
        day_shift = OperatingScheduleData(start_hour=6, end_hour=22, days_per_week=6, capacity_factor=0.8)
        self.assertTrue(is_factory_operating(day_shift, 6))
        self.assertFalse(is_factory_operating(day_shift, 22))
        self.assertFalse(is_factory_operating(day_shift, 3))

    def test_pipe_transfer_losses_and_distance(self) -> None:
        dist = euclidean_distance_3d_m(CoordinatesData(0, 0, 0), CoordinatesData(300, 0, 400))
        self.assertAlmostEqual(dist, 500.0)
        tr = calculate_pipe_transfer(
            source=self.src,
            demand=self.dem,
            distance_m=200.0,
            pipe_loss_per_100m_pct=2.0,
            min_temp_approach_c=15.0,
            allocated_power_kw=1000.0,
            duration_hours=4.0,
        )
        # 200m at 2%/100m = 4% loss
        self.assertAlmostEqual(tr.pipe_loss_kw, 40.0)
        self.assertAlmostEqual(tr.delivered_power_kw, 960.0)
        self.assertAlmostEqual(tr.sent_energy_kwh, 4000.0)
        self.assertAlmostEqual(tr.delivered_energy_kwh + tr.pipe_loss_kwh, tr.sent_energy_kwh)
        self.assertEqual(tr.status, "active")


class TestStorageAndORC(unittest.TestCase):
    def setUp(self) -> None:
        self.storage = StorageConfigurationData(
            id=uuid4(),
            name="Test Bank",
            medium="therminol_oil",
            capacity_kwh=10000.0,
            initial_energy_kwh=5000.0,
            min_soc_pct=10.0,
            max_soc_pct=90.0,
            max_charge_power_kw=2000.0,
            max_discharge_power_kw=2000.0,
            charge_efficiency_pct=90.0,
            discharge_efficiency_pct=90.0,
            hourly_loss_pct=1.0,
            operating_temp_c=280.0,
            coordinates=CoordinatesData(0, 0, 0),
        )
        self.orc = ORCConfigurationData(
            id=uuid4(),
            name="Test ORC",
            working_fluid="r245fa",
            min_input_temp_c=135.0,
            nominal_input_temp_c=260.0,
            min_thermal_input_kw=500.0,
            max_thermal_input_kw=3000.0,
            electrical_efficiency_pct=18.0,
            parasitic_load_pct=5.0,
            is_enabled=True,
            coordinates=CoordinatesData(20, 0, 0),
        )

    def test_storage_charge_discharge_bounds_and_losses(self) -> None:
        summary, soc_series, energy_series = simulate_storage(
            storage_config=self.storage,
            timestep_hours=1.0,
            charge_power_profile_kw=[2000.0, 2000.0, 0.0, 0.0],
            discharge_power_profile_kw=[0.0, 0.0, 2000.0, 2000.0],
        )
        for soc, energy in zip(soc_series, energy_series):
            self.assertGreaterEqual(soc, self.storage.min_soc_pct)
            self.assertLessEqual(soc, self.storage.max_soc_pct)
            self.assertGreaterEqual(energy, 1000.0)
            self.assertLessEqual(energy, 9000.0)

        # Storage internal conservation: final - initial == charged - discharged - losses
        lhs = summary.final_energy_kwh - summary.initial_energy_kwh
        rhs = summary.total_charged_kwh - summary.total_discharged_kwh - summary.total_losses_kwh
        self.assertAlmostEqual(lhs, rhs, places=5)
        self.assertGreater(summary.total_losses_kwh, 0.0)

    def test_storage_never_exceeds_max_soc(self) -> None:
        summary, soc_series, _ = simulate_storage(
            storage_config=self.storage,
            timestep_hours=2.0,
            charge_power_profile_kw=[5000.0, 5000.0, 5000.0],
            discharge_power_profile_kw=[0.0, 0.0, 0.0],
        )
        self.assertTrue(all(s <= self.storage.max_soc_pct + 1e-6 for s in soc_series))
        self.assertAlmostEqual(summary.fill_pct, self.storage.max_soc_pct, places=4)

    def test_orc_generation_and_rejected_heat(self) -> None:
        outcome = simulate_orc_detailed(
            orc_config=self.orc,
            thermal_input_kw=2000.0,
            source_temp_c=260.0,
            duration_hours=5.0,
            ambient_temp_c=25.0,
        )
        self.assertEqual(outcome.summary.operating_status, "generating")
        self.assertGreater(outcome.summary.net_electricity_kwh, 0.0)
        self.assertAlmostEqual(
            outcome.summary.net_electricity_kwh + outcome.summary.rejected_heat_kwh,
            outcome.summary.thermal_input_kwh,
            places=5,
        )
        self.assertAlmostEqual(
            outcome.gross_electricity_kwh - outcome.parasitic_loss_kwh,
            outcome.summary.net_electricity_kwh,
            places=5,
        )

    def test_orc_standby_when_below_min_temp_or_power(self) -> None:
        low_temp = simulate_orc(self.orc, 2000.0, source_temp_c=110.0, duration_hours=2.0, ambient_temp_c=25.0)
        self.assertEqual(low_temp.operating_status, "standby")
        self.assertEqual(low_temp.net_electricity_kwh, 0.0)
        self.assertAlmostEqual(low_temp.rejected_heat_kwh, 4000.0)


class TestFullSimulationAndConservation(unittest.TestCase):
    def test_sample_industrial_park_24h_simulation(self) -> None:
        sim_input = _load_sample_input()
        result = run_simulation(sim_input)
        eb = result.energy_balance

        self.assertEqual(result.status, "completed")
        self.assertTrue(eb.is_balanced)
        self.assertLessEqual(abs(eb.conservation_residual_kwh), CONSERVATION_TOLERANCE_KWH)
        self.assertEqual(len(result.timestep_series), 24)
        self.assertGreater(eb.total_waste_heat_kwh, 0.0)
        self.assertGreater(eb.internal_reuse_kwh, 0.0)
        self.assertGreater(eb.transferred_heat_delivered_kwh, 0.0)
        self.assertGreater(eb.energy_savings_usd, 0.0)
        self.assertGreater(eb.co2_avoided_kg, 0.0)

        # Verify no source is over-allocated in aggregated allocations
        max_source_kwh = {
            s.id: s.recoverable_power_kw * s.availability_factor * sim_input.settings.duration_hours
            for s in sim_input.heat_sources
        }
        alloc_by_source: dict[UUID, float] = {}
        for alloc in result.allocations:
            alloc_by_source[alloc.source_id] = alloc_by_source.get(alloc.source_id, 0.0) + alloc.allocated_energy_kwh
        for src_id, total_alloc_kwh in alloc_by_source.items():
            self.assertLessEqual(total_alloc_kwh, max_source_kwh[src_id] + 1e-4)

        # Verify 3D visualization data mirrors simulation outputs
        self.assertIsNotNone(result.visualization)
        vis = result.visualization
        assert vis is not None
        self.assertEqual(len(vis.factories), 4)
        self.assertAlmostEqual(vis.storage_fill_pct, result.storage_state.fill_pct, places=4)
        self.assertEqual(vis.orc_operating_status, result.orc_state.operating_status)
        self.assertGreater(len(vis.flows), 0)

    def test_ai_over_allocation_is_clamped_and_conserves_energy(self) -> None:
        sim_input = _load_sample_input()
        src = sim_input.heat_sources[0]
        dem = sim_input.heat_demands[1]  # Textile dyeing vat (130 C)
        # Propose physically impossible 50,000 kW from a 3,150 kW source
        impossible_ai = [
            HeatAllocationData(
                id=uuid4(),
                source_id=src.id,
                source_factory_id=src.factory_id,
                target_type="factory_transfer",
                target_id=dem.id,
                target_factory_id=dem.factory_id,
                allocated_power_kw=50000.0,
                allocated_energy_kwh=50000.0 * 24.0,
                source_temp_c=src.temperature_c,
                delivered_temp_c=src.temperature_c - 5.0,
                transfer_loss_kw=0.0,
                distance_m=150.0,
                priority_score=1.0,
            )
        ]
        clamped_input = SimulationEngineInput(
            simulation_id=uuid4(),
            scenario_name="Clamped AI Test",
            factories=sim_input.factories,
            heat_sources=sim_input.heat_sources,
            heat_demands=sim_input.heat_demands,
            storage_config=sim_input.storage_config,
            orc_config=sim_input.orc_config,
            settings=sim_input.settings,
            ai_allocations=impossible_ai,
            include_visualization=False,
        )
        result = run_simulation(clamped_input)
        self.assertTrue(result.energy_balance.is_balanced)
        self.assertLessEqual(abs(result.energy_balance.conservation_residual_kwh), CONSERVATION_TOLERANCE_KWH)
        self.assertIsNone(result.visualization)

    def test_energy_balance_validator_rejects_mismatch(self) -> None:
        bad = EnergyBalanceData(
            total_waste_heat_kwh=1000.0,
            total_recoverable_heat_kwh=800.0,
            unrecoverable_heat_kwh=200.0,
            internal_reuse_kwh=500.0,
            transferred_heat_sent_kwh=500.0,
            transferred_heat_delivered_kwh=480.0,
            transfer_losses_kwh=20.0,
            storage_charged_kwh=0.0,
            storage_discharged_kwh=0.0,
            storage_losses_kwh=0.0,
            storage_net_delta_kwh=0.0,
            orc_thermal_input_kwh=0.0,
            electricity_generated_kwh=0.0,
            orc_rejected_heat_kwh=0.0,
            rejected_heat_kwh=0.0,
            conservation_residual_kwh=-200.0,
            is_balanced=False,
            energy_savings_usd=0.0,
            co2_avoided_kg=0.0,
        )
        with self.assertRaises(ValueError):
            verify_energy_balance(bad)

    def test_storage_discharge_when_sources_inactive(self) -> None:
        sim_input = _load_sample_input()
        # Turn off all heat sources while storage starts with 7,500 kWh at 280 C
        no_sources = SimulationEngineInput(
            simulation_id=uuid4(),
            scenario_name="Storage Discharge Only",
            factories=sim_input.factories,
            heat_sources=[],
            heat_demands=sim_input.heat_demands,
            storage_config=sim_input.storage_config,
            orc_config=sim_input.orc_config,
            settings=SimulationSettingsData(
                duration_hours=6.5,
                timestep_hours=1.0,
                ambient_temp_c=28.0,
                internal_reuse_priority_pct=100.0,
                pipe_loss_per_100m_pct=1.5,
                min_temp_approach_c=15.0,
                electricity_price_usd_per_kwh=0.12,
                fuel_price_usd_per_kwh_thermal=0.05,
                co2_emission_factor_kg_per_kwh_thermal=0.22,
                co2_emission_factor_kg_per_kwh_electric=0.45,
                optimization_mode="rule_based",
            ),
            ai_allocations=None,
            include_visualization=True,
        )
        result = run_simulation(no_sources)
        self.assertTrue(result.energy_balance.is_balanced)
        self.assertEqual(len(result.timestep_series), 7)  # 6x1h + 1x0.5h
        self.assertGreater(result.energy_balance.storage_discharged_kwh, 0.0)
        self.assertLess(result.storage_state.final_energy_kwh, result.storage_state.initial_energy_kwh)
        assert result.visualization is not None
        self.assertTrue(any(f.flow_type == "from_storage" for f in result.visualization.flows))

    def test_orc_overload_caps_generation_and_accounts_rejected_heat(self) -> None:
        orc = ORCConfigurationData(
            id=uuid4(),
            name="Small ORC",
            working_fluid="r245fa",
            min_input_temp_c=135.0,
            nominal_input_temp_c=260.0,
            min_thermal_input_kw=500.0,
            max_thermal_input_kw=1000.0,
            electrical_efficiency_pct=18.0,
            parasitic_load_pct=5.0,
            is_enabled=True,
            coordinates=CoordinatesData(0, 0, 0),
        )
        outcome = simulate_orc_detailed(orc, thermal_input_kw=2500.0, source_temp_c=260.0, duration_hours=2.0, ambient_temp_c=25.0)
        self.assertEqual(outcome.summary.operating_status, "overloaded")
        self.assertAlmostEqual(outcome.summary.thermal_input_kwh, 5000.0)
        self.assertAlmostEqual(
            outcome.summary.net_electricity_kwh + outcome.summary.rejected_heat_kwh,
            5000.0,
            places=5,
        )


class TestPhase2ModularCalculations(unittest.TestCase):
    def test_heat_recovery_kw_vs_kwh_and_efficiency(self) -> None:
        src = HeatSourceData(
            id=uuid4(),
            factory_id=uuid4(),
            name="Furnace",
            source_type="furnace_offgas",
            thermal_power_kw=5000.0,
            recoverable_power_kw=4000.0,
            temperature_c=400.0,
            min_recoverable_temp_c=150.0,
            availability_factor=0.90,
            is_active=True,
        )
        outcome = calculate_heat_recovery(
            source=src,
            ambient_temp_c=25.0,
            duration_hours=3.0,
            schedule_capacity_factor=1.0,
            recovery_efficiency_pct=60.0,
        )
        # Gross = 5000 * 0.90 = 4500 kW; 60% eff = 2700 kW (< 3600 kW contract ceiling)
        self.assertAlmostEqual(outcome.gross_waste_heat_kw, 4500.0)
        self.assertAlmostEqual(outcome.recoverable_heat_kw, 2700.0)
        self.assertAlmostEqual(outcome.unrecovered_heat_kw, 1800.0)
        self.assertAlmostEqual(outcome.recoverable_heat_kwh, 8100.0)
        self.assertAlmostEqual(
            calculate_recovery_losses_kw(outcome.gross_waste_heat_kw, outcome.recoverable_heat_kw, 0.15),
            675.0,
        )
        self.assertAlmostEqual(
            calculate_unrecovered_heat_kw(outcome.gross_waste_heat_kw, outcome.recoverable_heat_kw),
            1800.0,
        )
        self.assertAlmostEqual(power_kw_to_energy_kwh(2700.0, 3.0), 8100.0)

    def test_transfer_efficiency_and_temperature_compatibility(self) -> None:
        loss_kw = calculate_transfer_losses_kw(
            sent_power_kw=1000.0,
            distance_m=200.0,
            pipe_loss_per_100m_pct=2.0,
            transfer_efficiency_pct=95.0,
        )
        deliv_kw = calculate_delivered_heat_kw(
            sent_power_kw=1000.0,
            distance_m=200.0,
            pipe_loss_per_100m_pct=2.0,
            transfer_efficiency_pct=95.0,
        )
        # Net transmission = (1 - 0.04) * 0.95 = 0.912 => 912 kW delivered, 88 kW lost
        self.assertAlmostEqual(deliv_kw, 912.0)
        self.assertAlmostEqual(loss_kw, 88.0)

        compat_ok = validate_temperature_compatibility(
            supply_temp_c=200.0, required_temp_c=160.0, min_temp_approach_c=15.0
        )
        self.assertTrue(compat_ok.is_compatible)
        compat_bad = validate_temperature_compatibility(
            supply_temp_c=170.0, required_temp_c=160.0, min_temp_approach_c=15.0
        )
        self.assertFalse(compat_bad.is_compatible)

    def test_storage_individual_functions_respect_limits(self) -> None:
        acc_in, stored, chg_loss = calculate_charging_energy_kwh(
            requested_charge_kw=5000.0,
            dt_hours=2.0,
            current_energy_kwh=8500.0,
            capacity_kwh=10000.0,
            max_soc_pct=95.0,  # max = 9500 => headroom 1000 kWh
            max_charge_power_kw=3000.0,
            charge_efficiency_pct=90.0,
        )
        self.assertAlmostEqual(stored, 1000.0)
        self.assertAlmostEqual(acc_in, 1000.0 / 0.9)
        self.assertAlmostEqual(acc_in - stored, chg_loss)

        deliv_out, withdrawn, dis_loss = calculate_discharging_energy_kwh(
            requested_discharge_kw=2000.0,
            dt_hours=1.0,
            current_energy_kwh=1500.0,
            capacity_kwh=10000.0,
            min_soc_pct=10.0,  # min = 1000 => dispatchable 500 kWh
            max_discharge_power_kw=2500.0,
            discharge_efficiency_pct=90.0,
        )
        self.assertAlmostEqual(withdrawn, 500.0)
        self.assertAlmostEqual(deliv_out, 450.0)
        self.assertAlmostEqual(withdrawn - deliv_out, dis_loss)

        st_loss = calculate_storage_losses_kwh(
            current_energy_kwh=5000.0, min_energy_kwh=1000.0, hourly_loss_pct=1.0, dt_hours=2.0
        )
        self.assertAlmostEqual(st_loss, 5000.0 * (1.0 - 0.99**2))

    def test_orc_never_exceeds_configured_efficiency(self) -> None:
        orc = ORCConfigurationData(
            id=uuid4(),
            name="ORC",
            working_fluid="r245fa",
            min_input_temp_c=135.0,
            nominal_input_temp_c=260.0,
            min_thermal_input_kw=500.0,
            max_thermal_input_kw=4000.0,
            electrical_efficiency_pct=18.0,
            parasitic_load_pct=6.0,
            is_enabled=True,
            coordinates=CoordinatesData(0, 0, 0),
        )
        # Even at high source temperature (450 C > nominal 260 C), efficiency <= 18.0%
        eff = calculate_orc_effective_efficiency_pct(
            orc_config=orc, thermal_input_kw=3000.0, source_temp_c=450.0, ambient_temp_c=20.0
        )
        self.assertLessEqual(eff, 18.0)
        gross, parasitic, net = calculate_orc_electricity_kwh(
            thermal_input_kw=3000.0,
            duration_hours=4.0,
            orc_config=orc,
            source_temp_c=450.0,
            ambient_temp_c=20.0,
        )
        self.assertLessEqual(gross, 3000.0 * 4.0 * 0.18 + 1e-6)
        self.assertAlmostEqual(gross - parasitic, net)
        rej = calculate_orc_rejected_heat_kwh(3000.0 * 4.0, net)
        self.assertAlmostEqual(net + rej, 12000.0)

    def test_rejected_heat_prevents_double_counting(self) -> None:
        rej_kw = calculate_unallocated_recoverable_heat_kw(
            recoverable_power_kw=3000.0,
            internal_reuse_kw=800.0,
            transferred_sent_kw=1200.0,
            storage_charged_kw=500.0,
            orc_input_kw=300.0,
        )
        self.assertAlmostEqual(rej_kw, 200.0)

        with self.assertRaises(ValueError):
            calculate_unallocated_recoverable_heat_kw(
                recoverable_power_kw=1000.0,
                internal_reuse_kw=600.0,
                transferred_sent_kw=500.0,
                storage_charged_kw=0.0,
                orc_input_kw=0.0,
            )

        breakdown = calculate_rejected_heat_breakdown_kwh(
            unrecoverable_waste_heat_kwh=1000.0,
            primary_rejected_recoverable_kwh=200.0,
            transfer_losses_kwh=50.0,
            storage_losses_kwh=30.0,
            orc_rejected_heat_kwh=410.0,
        )
        self.assertAlmostEqual(breakdown.total_ambient_heat_rejection_kwh, 1690.0)


class TestPhase3SimulationEdgeCases(unittest.TestCase):
    def test_zero_heat_production_with_empty_storage(self) -> None:
        base = _load_sample_input()
        empty_storage = StorageConfigurationData(
            id=base.storage_config.id,
            name=base.storage_config.name,
            medium=base.storage_config.medium,
            capacity_kwh=base.storage_config.capacity_kwh,
            initial_energy_kwh=base.storage_config.capacity_kwh * (base.storage_config.min_soc_pct / 100.0),
            min_soc_pct=base.storage_config.min_soc_pct,
            max_soc_pct=base.storage_config.max_soc_pct,
            max_charge_power_kw=base.storage_config.max_charge_power_kw,
            max_discharge_power_kw=base.storage_config.max_discharge_power_kw,
            charge_efficiency_pct=base.storage_config.charge_efficiency_pct,
            discharge_efficiency_pct=base.storage_config.discharge_efficiency_pct,
            hourly_loss_pct=base.storage_config.hourly_loss_pct,
            operating_temp_c=base.storage_config.operating_temp_c,
            coordinates=base.storage_config.coordinates,
        )
        zero_req = SimulationEngineInput(
            simulation_id=uuid4(),
            scenario_name="Zero Heat Production",
            factories=base.factories,
            heat_sources=[],
            heat_demands=base.heat_demands,
            storage_config=empty_storage,
            orc_config=base.orc_config,
            settings=base.settings,
            include_visualization=True,
        )
        res = run_simulation(zero_req)
        eb = res.energy_balance
        self.assertTrue(eb.is_balanced)
        self.assertEqual(eb.total_waste_heat_kwh, 0.0)
        self.assertEqual(eb.total_recoverable_heat_kwh, 0.0)
        self.assertEqual(eb.electricity_generated_kwh, 0.0)
        self.assertEqual(eb.storage_discharged_kwh, 0.0)
        self.assertEqual(res.orc_state.operating_status, "standby")

    def test_insufficient_heat_satisfies_partial_demand_without_deficit_violations(self) -> None:
        base = _load_sample_input()
        # Keep only one small 500 kW source against > 5000 kW total demand
        small_src = HeatSourceData(
            id=uuid4(),
            factory_id=base.factories[0].id,
            name="Small Source",
            source_type="kiln_exhaust",
            thermal_power_kw=800.0,
            recoverable_power_kw=500.0,
            temperature_c=350.0,
            min_recoverable_temp_c=120.0,
            availability_factor=1.0,
            is_active=True,
        )
        empty_storage = StorageConfigurationData(
            id=base.storage_config.id,
            name=base.storage_config.name,
            medium=base.storage_config.medium,
            capacity_kwh=10000.0,
            initial_energy_kwh=1000.0,
            min_soc_pct=10.0,
            max_soc_pct=95.0,
            max_charge_power_kw=2000.0,
            max_discharge_power_kw=2000.0,
            charge_efficiency_pct=90.0,
            discharge_efficiency_pct=90.0,
            hourly_loss_pct=0.5,
            operating_temp_c=280.0,
            coordinates=base.storage_config.coordinates,
        )
        res = run_simulation(
            SimulationEngineInput(
                simulation_id=uuid4(),
                scenario_name="Insufficient Heat",
                factories=base.factories,
                heat_sources=[small_src],
                heat_demands=base.heat_demands,
                storage_config=empty_storage,
                orc_config=base.orc_config,
                settings=base.settings,
            )
        )
        self.assertTrue(res.energy_balance.is_balanced)
        self.assertLessEqual(
            res.energy_balance.transferred_heat_sent_kwh,
            res.energy_balance.total_recoverable_heat_kwh + 1e-6,
        )
        self.assertGreater(res.energy_balance.transfer_losses_kwh, 0.0)

    def test_excess_heat_and_storage_full_route_surplus_to_orc_and_rejected(self) -> None:
        base = _load_sample_input()
        full_storage = StorageConfigurationData(
            id=base.storage_config.id,
            name=base.storage_config.name,
            medium=base.storage_config.medium,
            capacity_kwh=10000.0,
            initial_energy_kwh=9500.0,  # Already at 95% max_soc_pct
            min_soc_pct=10.0,
            max_soc_pct=95.0,
            max_charge_power_kw=2000.0,
            max_discharge_power_kw=2000.0,
            charge_efficiency_pct=95.0,
            discharge_efficiency_pct=95.0,
            hourly_loss_pct=0.0,  # Zero standby decay => strictly 0 headroom
            operating_temp_c=280.0,
            coordinates=base.storage_config.coordinates,
        )
        huge_source = HeatSourceData(
            id=uuid4(),
            factory_id=base.factories[0].id,
            name="Massive Kiln",
            source_type="kiln_exhaust",
            thermal_power_kw=20000.0,
            recoverable_power_kw=15000.0,
            temperature_c=400.0,
            min_recoverable_temp_c=120.0,
            availability_factor=1.0,
            is_active=True,
        )
        res = run_simulation(
            SimulationEngineInput(
                simulation_id=uuid4(),
                scenario_name="Storage Full & Excess Heat",
                factories=base.factories,
                heat_sources=[huge_source],
                heat_demands=[],
                storage_config=full_storage,
                orc_config=base.orc_config,
                settings=SimulationSettingsData(
                    duration_hours=4.0,
                    timestep_hours=1.0,
                    ambient_temp_c=25.0,
                    internal_reuse_priority_pct=100.0,
                    pipe_loss_per_100m_pct=1.5,
                    min_temp_approach_c=15.0,
                    electricity_price_usd_per_kwh=0.12,
                    fuel_price_usd_per_kwh_thermal=0.05,
                    co2_emission_factor_kg_per_kwh_thermal=0.22,
                    co2_emission_factor_kg_per_kwh_electric=0.45,
                    optimization_mode="rule_based",
                ),
            )
        )
        self.assertTrue(res.energy_balance.is_balanced)
        self.assertAlmostEqual(res.energy_balance.storage_charged_kwh, 0.0, places=5)
        self.assertLessEqual(res.storage_state.fill_pct, 95.0 + 1e-6)
        self.assertGreater(res.energy_balance.orc_thermal_input_kwh, 0.0)
        self.assertGreater(res.energy_balance.rejected_heat_kwh, 0.0)

    def test_storage_empty_cannot_discharge_below_min_soc(self) -> None:
        base = _load_sample_input()
        empty_storage = StorageConfigurationData(
            id=base.storage_config.id,
            name=base.storage_config.name,
            medium=base.storage_config.medium,
            capacity_kwh=10000.0,
            initial_energy_kwh=1000.0,  # At 10% min_soc_pct
            min_soc_pct=10.0,
            max_soc_pct=95.0,
            max_charge_power_kw=2000.0,
            max_discharge_power_kw=2000.0,
            charge_efficiency_pct=95.0,
            discharge_efficiency_pct=95.0,
            hourly_loss_pct=1.0,
            operating_temp_c=280.0,
            coordinates=base.storage_config.coordinates,
        )
        res = run_simulation(
            SimulationEngineInput(
                simulation_id=uuid4(),
                scenario_name="Storage Empty",
                factories=base.factories,
                heat_sources=[],
                heat_demands=base.heat_demands,
                storage_config=empty_storage,
                orc_config=base.orc_config,
                settings=base.settings,
            )
        )
        self.assertTrue(res.energy_balance.is_balanced)
        self.assertAlmostEqual(res.energy_balance.storage_discharged_kwh, 0.0, places=5)
        self.assertGreaterEqual(res.storage_state.fill_pct, 10.0 - 1e-6)

    def test_incompatible_temperatures_prevent_transfer(self) -> None:
        base = _load_sample_input()
        # Low-temp source (95 C) vs high-temp demand (210 C)
        low_temp_src = HeatSourceData(
            id=uuid4(),
            factory_id=base.factories[0].id,
            name="Low Temp Water",
            source_type="compressor_heat",
            thermal_power_kw=2000.0,
            recoverable_power_kw=1500.0,
            temperature_c=95.0,
            min_recoverable_temp_c=40.0,
            availability_factor=1.0,
            is_active=True,
        )
        high_temp_dem = HeatDemandData(
            id=uuid4(),
            factory_id=base.factories[2].id,
            name="High Temp Oven",
            process_type="drying",
            required_power_kw=1000.0,
            required_temperature_c=210.0,
        )
        res = run_simulation(
            SimulationEngineInput(
                simulation_id=uuid4(),
                scenario_name="Incompatible Temp",
                factories=base.factories,
                heat_sources=[low_temp_src],
                heat_demands=[high_temp_dem],
                storage_config=base.storage_config,
                orc_config=base.orc_config,
                settings=base.settings,
            )
        )
        self.assertTrue(res.energy_balance.is_balanced)
        self.assertEqual(res.energy_balance.transferred_heat_sent_kwh, 0.0)
        self.assertEqual(res.energy_balance.electricity_generated_kwh, 0.0)
        self.assertGreater(res.energy_balance.rejected_heat_kwh, 0.0)

    def test_competing_ai_allocations_do_not_double_allocate_source(self) -> None:
        base = _load_sample_input()
        src = base.heat_sources[0]
        dem1 = base.heat_demands[1]
        dem2 = base.heat_demands[2]
        competing = [
            HeatAllocationData(
                id=uuid4(),
                source_id=src.id,
                source_factory_id=src.factory_id,
                target_type="factory_transfer",
                target_id=dem1.id,
                target_factory_id=dem1.factory_id,
                allocated_power_kw=2500.0,
                allocated_energy_kwh=2500.0 * 24.0,
                source_temp_c=src.temperature_c,
                delivered_temp_c=src.temperature_c - 5.0,
                transfer_loss_kw=0.0,
                distance_m=160.0,
                priority_score=0.9,
            ),
            HeatAllocationData(
                id=uuid4(),
                source_id=src.id,
                source_factory_id=src.factory_id,
                target_type="factory_transfer",
                target_id=dem2.id,
                target_factory_id=dem2.factory_id,
                allocated_power_kw=2500.0,
                allocated_energy_kwh=2500.0 * 24.0,
                source_temp_c=src.temperature_c,
                delivered_temp_c=src.temperature_c - 5.0,
                transfer_loss_kw=0.0,
                distance_m=160.0,
                priority_score=0.8,
            ),
        ]
        res = run_simulation(
            SimulationEngineInput(
                simulation_id=uuid4(),
                scenario_name="Competing AI Allocations",
                factories=base.factories,
                heat_sources=[src],
                heat_demands=[dem1, dem2],
                storage_config=base.storage_config,
                orc_config=base.orc_config,
                settings=base.settings,
                ai_allocations=competing,
            )
        )
        self.assertTrue(res.energy_balance.is_balanced)
        self.assertLessEqual(
            res.energy_balance.transferred_heat_sent_kwh,
            res.energy_balance.total_recoverable_heat_kwh + 1e-5,
        )


class TestPhase8BPhysicsCorrections(unittest.TestCase):
    def _settings(self, duration_hours: float = 4.0, ambient_temp_c: float = 28.0) -> SimulationSettingsData:
        return SimulationSettingsData(
            duration_hours=duration_hours,
            timestep_hours=1.0,
            ambient_temp_c=ambient_temp_c,
            internal_reuse_priority_pct=100.0,
            pipe_loss_per_100m_pct=1.5,
            min_temp_approach_c=15.0,
            electricity_price_usd_per_kwh=0.12,
            fuel_price_usd_per_kwh_thermal=0.05,
            co2_emission_factor_kg_per_kwh_thermal=0.22,
            co2_emission_factor_kg_per_kwh_electric=0.45,
            optimization_mode="rule_based",
        )

    def test_phase1_storage_rejects_colder_source_and_accepts_sufficiently_hot_source(self) -> None:
        fac = FactoryData(
            id=uuid4(),
            name="Producer",
            factory_type="cement",
            role="producer",
            coordinates=CoordinatesData(100.0, 0.0, 0.0),
            operating_schedule=OperatingScheduleData(0, 24, 7, 1.0),
            is_active=True,
        )
        storage = StorageConfigurationData(
            id=uuid4(),
            name="320C Molten Salt",
            medium="molten_salt",
            capacity_kwh=10000.0,
            initial_energy_kwh=4000.0,
            min_soc_pct=10.0,
            max_soc_pct=95.0,
            max_charge_power_kw=2000.0,
            max_discharge_power_kw=2000.0,
            charge_efficiency_pct=94.0,
            discharge_efficiency_pct=92.0,
            hourly_loss_pct=0.0,
            operating_temp_c=320.0,
            coordinates=CoordinatesData(0.0, 0.0, 0.0),
        )
        disabled_orc = ORCConfigurationData(
            id=uuid4(),
            name="Disabled ORC",
            working_fluid="r245fa",
            min_input_temp_c=120.0,
            nominal_input_temp_c=220.0,
            min_thermal_input_kw=100.0,
            max_thermal_input_kw=1500.0,
            electrical_efficiency_pct=16.5,
            parasitic_load_pct=6.0,
            is_enabled=False,
            coordinates=CoordinatesData(50.0, 0.0, 0.0),
        )

        colder_src = HeatSourceData(
            id=uuid4(),
            factory_id=fac.id,
            name="265C Source",
            source_type="kiln_exhaust",
            thermal_power_kw=1500.0,
            recoverable_power_kw=1000.0,
            temperature_c=265.0,
            min_recoverable_temp_c=110.0,
            availability_factor=1.0,
            is_active=True,
        )
        res_cold = run_simulation(
            SimulationEngineInput(
                simulation_id=uuid4(),
                scenario_name="Phase1 Cold Source 265C vs 320C",
                factories=[fac],
                heat_sources=[colder_src],
                heat_demands=[],
                storage_config=storage,
                orc_config=disabled_orc,
                settings=self._settings(duration_hours=4.0),
                include_visualization=False,
            )
        )
        self.assertTrue(res_cold.energy_balance.is_balanced)
        self.assertAlmostEqual(res_cold.energy_balance.storage_charged_kwh, 0.0, places=6)
        self.assertAlmostEqual(res_cold.energy_balance.rejected_heat_kwh, 4000.0, places=6)

        # Hot source: 360 C at 100 m -> 1.5% loss => deliv ~357.51 C, minus 15 C = 342.51 C >= 320 C
        hotter_src = HeatSourceData(
            id=uuid4(),
            factory_id=fac.id,
            name="360C Source",
            source_type="kiln_exhaust",
            thermal_power_kw=1500.0,
            recoverable_power_kw=1000.0,
            temperature_c=360.0,
            min_recoverable_temp_c=110.0,
            availability_factor=1.0,
            is_active=True,
        )
        res_hot = run_simulation(
            SimulationEngineInput(
                simulation_id=uuid4(),
                scenario_name="Phase1 Hot Source 360C vs 320C",
                factories=[fac],
                heat_sources=[hotter_src],
                heat_demands=[],
                storage_config=storage,
                orc_config=disabled_orc,
                settings=self._settings(duration_hours=4.0),
                include_visualization=False,
            )
        )
        self.assertTrue(res_hot.energy_balance.is_balanced)
        # Expected independent loss: 4000 kWh * 1.5% = 60 kWh pipe loss; 3940 kWh arrives at tank
        self.assertAlmostEqual(res_hot.energy_balance.transfer_losses_kwh, 60.0, places=4)
        self.assertAlmostEqual(res_hot.energy_balance.storage_charged_kwh, 3940.0, places=4)
        self.assertAlmostEqual(res_hot.energy_balance.rejected_heat_kwh, 0.0, places=4)

    def test_phase2_orc_thermodynamic_feasibility_against_ambient_and_min_temp(self) -> None:
        orc = ORCConfigurationData(
            id=uuid4(),
            name="Test ORC",
            working_fluid="r245fa",
            min_input_temp_c=40.0,
            nominal_input_temp_c=220.0,
            min_thermal_input_kw=100.0,
            max_thermal_input_kw=2000.0,
            electrical_efficiency_pct=16.5,
            parasitic_load_pct=6.0,
            is_enabled=True,
            coordinates=CoordinatesData(0.0, 0.0, 0.0),
        )
        # 1. Source temperature below ambient (45 C < 50 C)
        below = simulate_orc_detailed(orc, thermal_input_kw=500.0, source_temp_c=45.0, duration_hours=2.0, ambient_temp_c=50.0)
        self.assertEqual(below.summary.operating_status, "standby")
        self.assertEqual(below.summary.net_electricity_kwh, 0.0)
        self.assertAlmostEqual(below.summary.rejected_heat_kwh, 1000.0)

        # 2. Source temperature equal to ambient (50 C == 50 C)
        equal = simulate_orc_detailed(orc, thermal_input_kw=500.0, source_temp_c=50.0, duration_hours=2.0, ambient_temp_c=50.0)
        self.assertEqual(equal.summary.operating_status, "standby")
        self.assertEqual(equal.summary.net_electricity_kwh, 0.0)
        self.assertAlmostEqual(equal.summary.rejected_heat_kwh, 1000.0)

        # 3. Source above ambient (100 C > 28 C) but below min_input_temp_c (135 C)
        orc_135 = ORCConfigurationData(
            id=orc.id,
            name=orc.name,
            working_fluid=orc.working_fluid,
            min_input_temp_c=135.0,
            nominal_input_temp_c=220.0,
            min_thermal_input_kw=100.0,
            max_thermal_input_kw=2000.0,
            electrical_efficiency_pct=16.5,
            parasitic_load_pct=6.0,
            is_enabled=True,
            coordinates=orc.coordinates,
        )
        below_min = simulate_orc_detailed(orc_135, thermal_input_kw=500.0, source_temp_c=100.0, duration_hours=2.0, ambient_temp_c=28.0)
        self.assertEqual(below_min.summary.operating_status, "standby")
        self.assertEqual(below_min.summary.net_electricity_kwh, 0.0)
        self.assertAlmostEqual(below_min.summary.rejected_heat_kwh, 1000.0)

        # 4. Valid operating temperature (220 C >= 135 C > 28 C)
        valid = simulate_orc_detailed(orc_135, thermal_input_kw=500.0, source_temp_c=220.0, duration_hours=2.0, ambient_temp_c=28.0)
        self.assertEqual(valid.summary.operating_status, "generating")
        self.assertGreater(valid.summary.net_electricity_kwh, 0.0)
        self.assertAlmostEqual(valid.summary.net_electricity_kwh + valid.summary.rejected_heat_kwh, 1000.0)

    def test_phase3_pipeline_losses_on_to_orc_and_from_storage(self) -> None:
        prod = FactoryData(
            id=uuid4(),
            name="Prod",
            factory_type="cement",
            role="producer",
            coordinates=CoordinatesData(0.0, 0.0, 0.0),
            operating_schedule=OperatingScheduleData(0, 24, 7, 1.0),
            is_active=True,
        )
        cons = FactoryData(
            id=uuid4(),
            name="Cons",
            factory_type="textile",
            role="consumer",
            coordinates=CoordinatesData(200.0, 0.0, 0.0),
            operating_schedule=OperatingScheduleData(0, 24, 7, 1.0),
            is_active=True,
        )
        storage = StorageConfigurationData(
            id=uuid4(),
            name="TES",
            medium="molten_salt",
            capacity_kwh=10000.0,
            initial_energy_kwh=5000.0,
            min_soc_pct=10.0,
            max_soc_pct=95.0,
            max_charge_power_kw=2000.0,
            max_discharge_power_kw=2000.0,
            charge_efficiency_pct=94.0,
            discharge_efficiency_pct=92.0,
            hourly_loss_pct=0.0,
            operating_temp_c=320.0,
            coordinates=CoordinatesData(100.0, 0.0, 0.0),  # 100 m from Cons
        )
        orc = ORCConfigurationData(
            id=uuid4(),
            name="ORC",
            working_fluid="r245fa",
            min_input_temp_c=120.0,
            nominal_input_temp_c=220.0,
            min_thermal_input_kw=100.0,
            max_thermal_input_kw=5000.0,
            electrical_efficiency_pct=16.5,
            parasitic_load_pct=6.0,
            is_enabled=True,
            coordinates=CoordinatesData(200.0, 0.0, 0.0),  # 200 m from Prod
        )

        # A. Factory -> ORC over 200 m at 1.5%/100m = 3.0% loss (source 240 C cannot charge 320 C storage)
        src_orc = HeatSourceData(
            id=uuid4(),
            factory_id=prod.id,
            name="Mid Grade",
            source_type="kiln_exhaust",
            thermal_power_kw=1500.0,
            recoverable_power_kw=1000.0,
            temperature_c=240.0,
            min_recoverable_temp_c=100.0,
            availability_factor=1.0,
            is_active=True,
        )
        res_orc = run_simulation(
            SimulationEngineInput(
                simulation_id=uuid4(),
                scenario_name="Phase3 Factory to ORC Loss",
                factories=[prod],
                heat_sources=[src_orc],
                heat_demands=[],
                storage_config=storage,
                orc_config=orc,
                settings=self._settings(duration_hours=2.0),
                include_visualization=False,
            )
        )
        # Sent = 2000 kWh; 3% pipe loss = 60 kWh; ORC evaporator receives 1940 kWh
        self.assertTrue(res_orc.energy_balance.is_balanced)
        self.assertAlmostEqual(res_orc.energy_balance.transfer_losses_kwh, 60.0, places=4)
        self.assertAlmostEqual(res_orc.energy_balance.orc_thermal_input_kwh, 1940.0, places=4)
        self.assertAlmostEqual(res_orc.energy_balance.transferred_heat_sent_kwh, 60.0, places=4)

        # B. Storage -> Factory over 100 m at 1.5%/100m = 1.5% loss (tank dispatchable = 4000 kWh, discharge_eff = 92%)
        dem = HeatDemandData(
            id=uuid4(),
            factory_id=cons.id,
            name="Demand",
            process_type="dyeing",
            required_power_kw=1000.0,
            required_temperature_c=150.0,
            priority=1,
        )
        res_dis = run_simulation(
            SimulationEngineInput(
                simulation_id=uuid4(),
                scenario_name="Phase3 TES Discharge Pipe Loss",
                factories=[prod, cons],
                heat_sources=[],
                heat_demands=[dem],
                storage_config=storage,
                orc_config=orc,
                settings=self._settings(duration_hours=4.0),
                include_visualization=False,
            )
        )
        eb_dis = res_dis.energy_balance
        # Withdrawn = 4000 kWh -> storage conversion loss = 320 kWh -> discharged into pipe = 3680 kWh
        # Discharge pipe loss = 3680 * 0.015 = 55.2 kWh -> factory delivered = 3624.8 kWh
        self.assertTrue(eb_dis.is_balanced)
        self.assertAlmostEqual(eb_dis.storage_discharged_kwh, 3680.0, places=4)
        self.assertAlmostEqual(eb_dis.storage_losses_kwh, 320.0, places=4)
        self.assertAlmostEqual(eb_dis.storage_net_delta_kwh, -4000.0, places=4)
        self.assertAlmostEqual(eb_dis.transfer_losses_kwh, 55.2, places=4)
        self.assertAlmostEqual(eb_dis.energy_savings_usd, 3624.8 * 0.05, places=4)

    def test_phase4_verify_energy_balance_catches_all_subsection_violations(self) -> None:
        base = EnergyBalanceData(
            total_waste_heat_kwh=1000.0,
            total_recoverable_heat_kwh=800.0,
            unrecoverable_heat_kwh=200.0,
            internal_reuse_kwh=300.0,
            transferred_heat_sent_kwh=200.0,
            transferred_heat_delivered_kwh=190.0,
            transfer_losses_kwh=10.0,
            storage_charged_kwh=150.0,
            storage_discharged_kwh=0.0,
            storage_losses_kwh=5.0,
            storage_net_delta_kwh=145.0,
            orc_thermal_input_kwh=100.0,
            electricity_generated_kwh=18.0,
            orc_rejected_heat_kwh=82.0,
            rejected_heat_kwh=50.0,
            conservation_residual_kwh=0.0,
            is_balanced=True,
            energy_savings_usd=50.0,
            co2_avoided_kg=120.0,
        )
        self.assertTrue(verify_energy_balance(base).is_balanced)

        # 1. Waste heat != recoverable + unrecoverable
        with self.assertRaisesRegex(ValueError, "Waste heat conservation"):
            verify_energy_balance(EnergyBalanceData(**{**base.__dict__, "unrecoverable_heat_kwh": 100.0}))

        # 4. Storage tank delta mismatch
        with self.assertRaisesRegex(ValueError, "Storage tank conservation"):
            verify_energy_balance(EnergyBalanceData(**{**base.__dict__, "storage_net_delta_kwh": 999.0}))

        # 5. Storage discharge vs delivered + discharge_pipe_loss mismatch
        dis_eb = EnergyBalanceData(
            **{
                **base.__dict__,
                "storage_discharged_kwh": 100.0,
                "transfer_losses_kwh": 12.0,
                "storage_net_delta_kwh": 45.0,
            }
        )
        self.assertTrue(
            verify_energy_balance(
                dis_eb,
                storage_delivered_to_factory_kwh=98.0,
                storage_discharge_pipe_losses_kwh=2.0,
            ).is_balanced
        )
        with self.assertRaisesRegex(ValueError, "Storage discharge conservation"):
            verify_energy_balance(
                dis_eb,
                storage_delivered_to_factory_kwh=90.0,
                storage_discharge_pipe_losses_kwh=2.0,
            )

        # 6. ORC input != electricity + orc_rejected_heat
        with self.assertRaisesRegex(ValueError, "ORC conservation"):
            verify_energy_balance(EnergyBalanceData(**{**base.__dict__, "orc_rejected_heat_kwh": 50.0}))

    def test_weekly_operating_schedule_respects_days_per_week_over_168h(self) -> None:
        sched_5d = OperatingScheduleData(start_hour=0, end_hour=24, days_per_week=5, capacity_factor=1.0)
        for d in range(5):
            self.assertTrue(is_factory_operating(sched_5d, hour_of_day=12, day_of_week=d))
        for d in (5, 6):
            self.assertFalse(is_factory_operating(sched_5d, hour_of_day=12, day_of_week=d))

        storage = StorageConfigurationData(
            id=uuid4(),
            name="TES",
            medium="molten_salt",
            capacity_kwh=10000.0,
            initial_energy_kwh=2000.0,
            min_soc_pct=10.0,
            max_soc_pct=95.0,
            max_charge_power_kw=2000.0,
            max_discharge_power_kw=2000.0,
            charge_efficiency_pct=94.0,
            discharge_efficiency_pct=92.0,
            hourly_loss_pct=0.0,
            operating_temp_c=320.0,
            coordinates=CoordinatesData(100.0, 0.0, 0.0),
        )
        orc = ORCConfigurationData(
            id=uuid4(),
            name="ORC",
            working_fluid="r245fa",
            min_input_temp_c=120.0,
            nominal_input_temp_c=220.0,
            min_thermal_input_kw=100.0,
            max_thermal_input_kw=1500.0,
            electrical_efficiency_pct=16.5,
            parasitic_load_pct=6.0,
            is_enabled=False,
            coordinates=CoordinatesData(30.0, 0.0, 0.0),
        )

        def _run_for_days(days: int):
            fac = FactoryData(
                id=uuid4(),
                name=f"Factory_{days}d",
                factory_type="cement",
                role="producer",
                coordinates=CoordinatesData(0.0, 0.0, 0.0),
                operating_schedule=OperatingScheduleData(0, 24, days, 1.0),
                is_active=True,
            )
            src = HeatSourceData(
                id=uuid4(),
                factory_id=fac.id,
                name="Kiln",
                source_type="kiln_exhaust",
                thermal_power_kw=1000.0,
                recoverable_power_kw=500.0,
                temperature_c=360.0,
                min_recoverable_temp_c=120.0,
                availability_factor=1.0,
                is_active=True,
            )
            return run_simulation(
                SimulationEngineInput(
                    simulation_id=uuid4(),
                    scenario_name=f"168h_{days}d",
                    factories=[fac],
                    heat_sources=[src],
                    heat_demands=[],
                    storage_config=storage,
                    orc_config=orc,
                    settings=self._settings(duration_hours=168.0),
                    include_visualization=False,
                )
            )

        res_5d = _run_for_days(5)
        res_7d = _run_for_days(7)
        self.assertTrue(res_5d.energy_balance.is_balanced)
        self.assertTrue(res_7d.energy_balance.is_balanced)
        self.assertAlmostEqual(res_5d.energy_balance.total_waste_heat_kwh, 5 * 24 * 1000.0, places=4)
        self.assertAlmostEqual(res_5d.energy_balance.total_recoverable_heat_kwh, 5 * 24 * 500.0, places=4)
        self.assertAlmostEqual(res_7d.energy_balance.total_waste_heat_kwh, 7 * 24 * 1000.0, places=4)
        self.assertAlmostEqual(res_7d.energy_balance.total_recoverable_heat_kwh, 7 * 24 * 500.0, places=4)
        # Non-operating days (hours 120..167) emit zero recoverable heat
        self.assertTrue(all(pt.recoverable_heat_kwh == 0.0 for pt in res_5d.timestep_series[120:]))


if __name__ == "__main__":
    unittest.main()
