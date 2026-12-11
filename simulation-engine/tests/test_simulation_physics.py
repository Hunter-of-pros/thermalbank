"""Physical simulation and energy conservation tests for ThermalBank Simulation Engine."""

from __future__ import annotations

import sys
from pathlib import Path
from uuid import uuid4

import pytest

SIM_DIR = Path(__file__).resolve().parent.parent
if str(SIM_DIR) not in sys.path:
    sys.path.insert(0, str(SIM_DIR))

from thermalbank_engine.contracts import (  # noqa: E402
    CoordinatesData,
    FactoryData,
    HeatAllocationData,
    HeatDemandData,
    HeatSourceData,
    ORCConfigurationData,
    SimulationEngineInput,
    SimulationSettingsData,
    StorageConfigurationData,
)
from thermalbank_engine.simulation import run_simulation  # noqa: E402


def _base_input(
    src_temp: float = 340.0,
    src_kw: float = 1000.0,
    dem_temp: float = 140.0,
    dem_kw: float = 600.0,
    alloc_kw: float = 600.0,
    max_charge_kw: float = 500.0,
    orc_enabled: bool = True,
    pipe_loss_pct: float = 1.0,
) -> SimulationEngineInput:
    f1, f2 = uuid4(), uuid4()
    s1, d1 = uuid4(), uuid4()
    return SimulationEngineInput(
        simulation_id=uuid4(),
        scenario_name="Physics_Test",
        factories=[
            FactoryData(id=f1, name="Sup", factory_type="cement", role="supplier", coordinates=CoordinatesData(0, 0, 0), operating_schedule="00:00-24:00"),
            FactoryData(id=f2, name="Con", factory_type="textile", role="consumer", coordinates=CoordinatesData(500, 0, 0), operating_schedule="00:00-24:00"),
        ],
        heat_sources=[
            HeatSourceData(id=s1, factory_id=f1, name="Kiln", source_type="exhaust", thermal_power_kw=src_kw, recoverable_power_kw=src_kw, temperature_c=src_temp, min_recoverable_temp_c=100.0),
        ],
        heat_demands=[
            HeatDemandData(id=d1, factory_id=f2, name="Dyeing", process_type="steam", required_power_kw=dem_kw, required_temperature_c=dem_temp),
        ],
        storage_config=StorageConfigurationData(
            id=uuid4(), name="TES", medium="oil", capacity_kwh=2000.0, initial_energy_kwh=0.0,
            min_soc_pct=10.0, max_soc_pct=95.0, max_charge_power_kw=max_charge_kw, max_discharge_power_kw=500.0,
            charge_efficiency_pct=90.0, discharge_efficiency_pct=90.0, hourly_loss_pct=0.5, operating_temp_c=200.0,
            coordinates=CoordinatesData(0, 0, 0),
        ),
        orc_config=ORCConfigurationData(
            id=uuid4(), name="ORC", working_fluid="R245fa", min_input_temp_c=150.0, nominal_input_temp_c=250.0,
            min_thermal_input_kw=100.0, max_thermal_input_kw=1000.0, electrical_efficiency_pct=14.0,
            parasitic_load_pct=5.0, is_enabled=orc_enabled, coordinates=CoordinatesData(0, 0, 0),
        ),
        settings=SimulationSettingsData(
            duration_hours=1, timestep_hours=1.0, ambient_temp_c=25.0, internal_reuse_priority_pct=100.0,
            pipe_loss_per_100m_pct=pipe_loss_pct, min_temp_approach_c=10.0,
            electricity_price_usd_per_kwh=0.12, fuel_price_usd_per_kwh_thermal=0.04,
            co2_emission_factor_kg_per_kwh_thermal=0.2, co2_emission_factor_kg_per_kwh_electric=0.5,
            optimization_mode="ai_assisted",
        ),
        ai_allocations=[
            HeatAllocationData(
                id=uuid4(), source_id=s1, source_factory_id=f1, target_type="factory_transfer",
                target_id=d1, target_factory_id=f2, allocated_power_kw=alloc_kw, allocated_energy_kwh=alloc_kw,
                source_temp_c=src_temp, delivered_temp_c=src_temp, transfer_loss_kw=0.0, distance_m=500.0, priority_score=1.0,
            )
        ] if alloc_kw > 0 else [],
    )


def test_valid_heat_transfer_and_pipe_losses() -> None:
    res = run_simulation(_base_input())
    assert res.status == "completed"
    assert res.energy_balance.is_balanced is True
    assert res.energy_balance.transferred_heat_sent_kwh == 600.0
    assert res.energy_balance.transfer_losses_kwh == 30.0  # 500m * 1%/100m = 5% of 600
    assert res.energy_balance.transferred_heat_delivered_kwh == 570.0


def test_temperature_incompatibility_rejected() -> None:
    res = run_simulation(_base_input(src_temp=145.0, dem_temp=140.0))  # 145 - 10 < 140
    assert res.energy_balance.transferred_heat_sent_kwh == 0.0
    assert res.energy_balance.is_balanced is True


def test_storage_charging_and_losses() -> None:
    res = run_simulation(_base_input(src_kw=1000.0, alloc_kw=600.0, max_charge_kw=300.0, orc_enabled=False))
    assert res.storage_state.total_charged_kwh == 300.0
    assert res.storage_state.final_energy_kwh < 300.0
    assert res.energy_balance.is_balanced is True


def test_orc_feasibility_and_generation() -> None:
    res = run_simulation(_base_input(src_kw=1000.0, alloc_kw=600.0, max_charge_kw=0.0, orc_enabled=True))
    assert res.orc_state.operating_status == "running"
    assert res.orc_state.thermal_input_kwh == 400.0
    assert res.orc_state.net_electricity_kwh > 0.0
    assert res.energy_balance.is_balanced is True


def test_zero_heat_transfer() -> None:
    res = run_simulation(_base_input(alloc_kw=0.0, max_charge_kw=0.0, orc_enabled=False))
    assert res.energy_balance.transferred_heat_sent_kwh == 0.0
    assert res.energy_balance.rejected_heat_kwh == 1000.0
    assert res.energy_balance.is_balanced is True


def test_negative_values_raise() -> None:
    req = _base_input(src_kw=-50.0)
    with pytest.raises(ValueError, match="Negative"):
        run_simulation(req)
