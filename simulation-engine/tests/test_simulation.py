"""Focused regression tests for simulation storage and ORC toggles."""

import sys
from pathlib import Path
from uuid import uuid4

_SIM_DIR = str(Path(__file__).resolve().parents[1])
if _SIM_DIR not in sys.path:
    sys.path.insert(0, _SIM_DIR)

from thermalbank_engine.contracts import (  # noqa: E402
    CoordinatesData,
    FactoryData,
    HeatDemandData,
    HeatSourceData,
    ORCConfigurationData,
    OperatingScheduleData,
    SimulationEngineInput,
    SimulationSettingsData,
    StorageConfigurationData,
)
from thermalbank_engine.simulation import run_simulation  # noqa: E402


def test_simulation_storage_and_orc_toggles() -> None:
    f_id = uuid4()
    coords = CoordinatesData(x_m=0.0, y_m=0.0, z_m=0.0)
    sched = OperatingScheduleData(start_hour=0, end_hour=24, days_per_week=7, capacity_factor=1.0)
    settings = SimulationSettingsData(
        duration_hours=4,
        timestep_hours=1.0,
        ambient_temp_c=25.0,
        optimization_mode="rule_based",
        internal_reuse_priority_pct=80.0,
        pipe_loss_per_100m_pct=1.5,
        min_temp_approach_c=10.0,
        electricity_price_usd_per_kwh=0.12,
        fuel_price_usd_per_kwh_thermal=0.05,
        co2_emission_factor_kg_per_kwh_thermal=0.202,
        co2_emission_factor_kg_per_kwh_electric=0.45,
    )

    sim_input = SimulationEngineInput(
        simulation_id=uuid4(),
        scenario_name="Toggle Test",
        factories=[
            FactoryData(
                id=f_id,
                name="Test Plant",
                factory_type="cement",
                role="prosumer",
                coordinates=coords,
                operating_schedule=sched,
                is_active=True,
            )
        ],
        heat_sources=[
            HeatSourceData(
                id=uuid4(),
                factory_id=f_id,
                name="Kiln",
                source_type="kiln_exhaust",
                thermal_power_kw=1200.0,
                recoverable_power_kw=1000.0,
                temperature_c=320.0,
                min_recoverable_temp_c=120.0,
                availability_factor=1.0,
                is_active=True,
            )
        ],
        heat_demands=[
            HeatDemandData(
                id=uuid4(),
                factory_id=f_id,
                name="Preheater",
                process_type="preheating",
                required_power_kw=400.0,
                required_temperature_c=120.0,
                max_temperature_c=250.0,
                priority=1,
                flexible=False,
                is_active=True,
            )
        ],
        storage_config=StorageConfigurationData(
            id=uuid4(),
            name="Zero Storage",
            medium="molten_salt",
            capacity_kwh=0.0,
            initial_energy_kwh=0.0,
            min_soc_pct=10.0,
            max_soc_pct=95.0,
            max_charge_power_kw=0.0,
            max_discharge_power_kw=0.0,
            charge_efficiency_pct=94.0,
            discharge_efficiency_pct=92.0,
            hourly_loss_pct=0.35,
            operating_temp_c=300.0,
            coordinates=coords,
        ),
        orc_config=ORCConfigurationData(
            id=uuid4(),
            name="Disabled ORC",
            working_fluid="r245fa",
            min_input_temp_c=120.0,
            nominal_input_temp_c=220.0,
            min_thermal_input_kw=150.0,
            max_thermal_input_kw=1000.0,
            electrical_efficiency_pct=16.5,
            parasitic_load_pct=6.0,
            coordinates=coords,
            is_enabled=False,
        ),
        settings=settings,
    )

    result = run_simulation(sim_input)
    assert result.status == "completed"
    assert result.storage_state.total_charged_kwh == 0.0
    assert result.orc_state.operating_status == "standby"
    assert result.orc_state.net_electricity_kwh == 0.0
    assert result.energy_balance.rejected_heat_kwh == 2400.0
