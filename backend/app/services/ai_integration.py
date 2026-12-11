"""Backend integration adapter connecting AI Engine (Phase 5) and Simulation Engine.

Owned by Member 2 (`backend/app/services/`).
Does not duplicate AI algorithms or simulation physics.
"""

from __future__ import annotations

import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable
from uuid import uuid4

import pandas as pd

REPO_ROOT = Path(__file__).resolve().parents[3]
AI_ENGINE_DIR = REPO_ROOT / "ai-engine"
SIM_ENGINE_DIR = REPO_ROOT / "simulation-engine"

for _p in (str(AI_ENGINE_DIR), str(SIM_ENGINE_DIR)):
    if _p not in sys.path:
        sys.path.insert(0, _p)

from orchestration.pipeline import UnifiedAIPipelineResult, run_ai_pipeline  # noqa: E402
from thermalbank_engine.contracts import (  # noqa: E402
    CoordinatesData as SimCoordinatesData,
    FactoryData as SimFactoryData,
    HeatAllocationData as SimHeatAllocationData,
    HeatDemandData as SimHeatDemandData,
    HeatSourceData as SimHeatSourceData,
    ORCConfigurationData as SimORCConfig,
    SimulationEngineInput,
    SimulationSettingsData as SimSettingsData,
    StorageConfigurationData as SimStorageConfig,
)
from thermalbank_engine.simulation import run_simulation  # noqa: E402


@dataclass(frozen=True)
class BackendIntegrationResult:
    ai_result: UnifiedAIPipelineResult
    simulation_input: SimulationEngineInput
    simulation_result: Any | None
    simulation_status: str
    error_message: str | None
    data_classification: str
    data_source: str


def build_simulation_engine_input(
    factories_df: pd.DataFrame,
    ai_result: UnifiedAIPipelineResult,
    scenario_name: str = "AI_Phase5_Integrated_Run",
) -> SimulationEngineInput:
    """Hydrate SimulationEngineInput from validated factory data and Phase 2 allocations."""
    fac_id_map = {str(fid): uuid4() for fid in factories_df["factory_id"]}
    sim_factories: list[SimFactoryData] = []
    sim_sources: list[SimHeatSourceData] = []
    sim_demands: list[SimHeatDemandData] = []
    src_id_map: dict[str, Any] = {}
    dem_id_map: dict[str, Any] = {}

    for _, row in factories_df.iterrows():
        fid_str = str(row["factory_id"])
        f_uuid = fac_id_map[fid_str]
        sim_factories.append(
            SimFactoryData(
                id=f_uuid,
                name=str(row["factory_name"]),
                factory_type=str(row["industry_type"]),
                role="hybrid",
                coordinates=SimCoordinatesData(
                    x_m=0.0,
                    y_m=0.0,
                    z_m=0.0,
                    latitude=float(row["latitude"]),
                    longitude=float(row["longitude"]),
                ),
                operating_schedule=str(row.get("operating_schedule", "00:00-24:00")),
            )
        )
        s_uuid = uuid4()
        src_id_map[fid_str] = s_uuid
        sim_sources.append(
            SimHeatSourceData(
                id=s_uuid,
                factory_id=f_uuid,
                name=f"{fid_str}_source",
                source_type="waste_heat",
                thermal_power_kw=float(row["available_thermal_power_kw"]),
                recoverable_power_kw=max(0.0, float(row["available_thermal_power_kw"]) - float(row["heat_demand_kw"])),
                temperature_c=float(row["source_temperature_c"]),
                min_recoverable_temp_c=float(row["required_temperature_c"]),
            )
        )
        d_uuid = uuid4()
        dem_id_map[fid_str] = d_uuid
        sim_demands.append(
            SimHeatDemandData(
                id=d_uuid,
                factory_id=f_uuid,
                name=f"{fid_str}_demand",
                process_type="process_heat",
                required_power_kw=float(row["heat_demand_kw"]),
                required_temperature_c=float(row["required_temperature_c"]),
            )
        )

    sim_allocations: list[SimHeatAllocationData] = []
    for a in ai_result.optimization_result.allocations:
        sim_allocations.append(
            SimHeatAllocationData(
                id=uuid4(),
                source_id=src_id_map[a.supplier_factory_id],
                source_factory_id=fac_id_map[a.supplier_factory_id],
                target_type="factory_transfer",
                target_id=dem_id_map[a.consumer_factory_id],
                target_factory_id=fac_id_map[a.consumer_factory_id],
                allocated_power_kw=a.allocated_thermal_power_kw,
                allocated_energy_kwh=a.allocated_thermal_power_kw,
                source_temp_c=a.source_temperature_c,
                delivered_temp_c=a.source_temperature_c,
                transfer_loss_kw=0.0,
                distance_m=a.transfer_distance_km * 1000.0,
                priority_score=1.0,
            )
        )

    return SimulationEngineInput(
        simulation_id=uuid4(),
        scenario_name=scenario_name,
        factories=sim_factories,
        heat_sources=sim_sources,
        heat_demands=sim_demands,
        storage_config=SimStorageConfig(
            id=uuid4(),
            name="Park_TES_Placeholder",
            medium="thermal_oil",
            capacity_kwh=float(factories_df["storage_capacity_kwh_th"].sum()) if "storage_capacity_kwh_th" in factories_df.columns else 0.0,
            initial_energy_kwh=0.0,
            min_soc_pct=10.0,
            max_soc_pct=95.0,
            max_charge_power_kw=0.0,
            max_discharge_power_kw=0.0,
            charge_efficiency_pct=90.0,
            discharge_efficiency_pct=90.0,
            hourly_loss_pct=0.5,
            operating_temp_c=200.0,
            coordinates=SimCoordinatesData(x_m=0.0, y_m=0.0, z_m=0.0),
        ),
        orc_config=SimORCConfig(
            id=uuid4(),
            name="Park_ORC_Placeholder",
            working_fluid="R245fa",
            min_input_temp_c=150.0,
            nominal_input_temp_c=250.0,
            min_thermal_input_kw=100.0,
            max_thermal_input_kw=5000.0,
            electrical_efficiency_pct=14.0,
            parasitic_load_pct=5.0,
            is_enabled=bool(factories_df["orc_candidate"].any()) if "orc_candidate" in factories_df.columns else False,
            coordinates=SimCoordinatesData(x_m=0.0, y_m=0.0, z_m=0.0),
        ),
        settings=SimSettingsData(
            duration_hours=1,
            timestep_hours=1.0,
            ambient_temp_c=25.0,
            internal_reuse_priority_pct=100.0,
            pipe_loss_per_100m_pct=0.0,
            min_temp_approach_c=10.0,
            electricity_price_usd_per_kwh=0.12,
            fuel_price_usd_per_kwh_thermal=0.04,
            co2_emission_factor_kg_per_kwh_thermal=0.2,
            co2_emission_factor_kg_per_kwh_electric=0.5,
            optimization_mode="ai_assisted",
        ),
        ai_allocations=sim_allocations,
        include_visualization=False,
    )


def run_backend_ai_and_simulation(
    factories_df: pd.DataFrame,
    hourly_df: pd.DataFrame,
    target_timestamp: str | None = None,
    simulation_runner: Callable[[SimulationEngineInput], Any] | None = None,
) -> BackendIntegrationResult:
    """Run AI Engine pipeline and invoke Simulation Engine for physical validation."""
    ai_res = run_ai_pipeline(
        factories_df=factories_df,
        hourly_df=hourly_df,
        target_timestamp=target_timestamp,
    )
    sim_input = build_simulation_engine_input(factories_df, ai_res)
    runner = simulation_runner if simulation_runner is not None else run_simulation

    try:
        sim_res = runner(sim_input)
        sim_status = "SIMULATION_VALIDATED"
        err_msg = None
    except NotImplementedError as exc:
        sim_res = None
        sim_status = "SIMULATION_UNAVAILABLE"
        err_msg = str(exc)
    except Exception as exc:  # noqa: BLE001
        sim_res = None
        sim_status = "SIMULATION_FAILED"
        err_msg = str(exc)

    return BackendIntegrationResult(
        ai_result=ai_res,
        simulation_input=sim_input,
        simulation_result=sim_res,
        simulation_status=sim_status,
        error_message=err_msg,
        data_classification=ai_res.data_classification,
        data_source=ai_res.data_source,
    )
