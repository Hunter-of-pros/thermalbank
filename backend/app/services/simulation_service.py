"""Simulation, Storage, and ORC service layer (delegates physics to simulation-engine)."""

import sys
from pathlib import Path
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.domain import (
    FactoryModel,
    HeatDemandModel,
    HeatSourceModel,
    ORCConfigModel,
    SimulationRunModel,
    StorageConfigModel,
)
from app.schemas.domain import (
    ORCConfiguration,
    ORCSimulateRequest,
    ORCSimulateResult,
    SimulationCompareRequest,
    SimulationCompareResult,
    SimulationRequest,
    SimulationResult,
    StorageConfiguration,
    StorageSimulateRequest,
    StorageSimulateResult,
)

_REPO_ROOT = Path(__file__).resolve().parents[3]
_SIM_ENGINE_DIR = str(_REPO_ROOT / "simulation-engine")
if _SIM_ENGINE_DIR not in sys.path:
    sys.path.insert(0, _SIM_ENGINE_DIR)


def _get_storage_or_404(db: Session) -> StorageConfigModel:
    storage = db.scalar(select(StorageConfigModel).limit(1))
    if not storage:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error_code": "STORAGE_NOT_FOUND", "message": "No storage configuration found."},
        )
    return storage


def _get_orc_or_404(db: Session) -> ORCConfigModel:
    orc = db.scalar(select(ORCConfigModel).limit(1))
    if not orc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error_code": "ORC_NOT_FOUND", "message": "No ORC configuration found."},
        )
    return orc


def run_simulation_service(db: Session, payload: SimulationRequest) -> SimulationResult:
    """Load active entities from DB, delegate to thermalbank_engine.simulation.run_simulation, and persist result."""
    try:
        from uuid import uuid4

        from thermalbank_engine.contracts import (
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
        from thermalbank_engine.simulation import run_simulation
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"error_code": "SIMULATION_ENGINE_UNAVAILABLE", "message": f"Simulation engine import failed: {exc}"},
        ) from exc

    factories = db.scalars(select(FactoryModel).where(FactoryModel.is_active.is_(True))).all()
    sources = db.scalars(select(HeatSourceModel).where(HeatSourceModel.is_active.is_(True))).all()
    demands = db.scalars(select(HeatDemandModel).where(HeatDemandModel.is_active.is_(True))).all()
    storage = _get_storage_or_404(db)
    orc = _get_orc_or_404(db)

    sim_id = uuid4()
    engine_input = SimulationEngineInput(
        simulation_id=sim_id,
        scenario_name=payload.scenario_name,
        factories=[
            FactoryData(
                id=f.id,
                name=f.name,
                factory_type=f.factory_type,
                role=f.role,
                coordinates=CoordinatesData(**f.coordinates),
                operating_schedule=OperatingScheduleData(**f.operating_schedule),
                is_active=f.is_active,
            )
            for f in factories
        ],
        heat_sources=[
            HeatSourceData(
                id=s.id,
                factory_id=s.factory_id,
                name=s.name,
                source_type=s.source_type,
                thermal_power_kw=s.thermal_power_kw,
                recoverable_power_kw=s.recoverable_power_kw,
                temperature_c=s.temperature_c,
                min_recoverable_temp_c=s.min_recoverable_temp_c,
                availability_factor=s.availability_factor,
                is_active=s.is_active,
            )
            for s in sources
        ],
        heat_demands=[
            HeatDemandData(
                id=d.id,
                factory_id=d.factory_id,
                name=d.name,
                process_type=d.process_type,
                required_power_kw=d.required_power_kw,
                required_temperature_c=d.required_temperature_c,
                max_temperature_c=d.max_temperature_c,
                priority=d.priority,
                flexible=d.flexible,
                is_active=d.is_active,
            )
            for d in demands
        ],
        storage_config=StorageConfigurationData(
            id=storage.id,
            name=storage.name,
            medium=storage.medium,
            capacity_kwh=storage.capacity_kwh,
            initial_energy_kwh=storage.initial_energy_kwh,
            min_soc_pct=storage.min_soc_pct,
            max_soc_pct=storage.max_soc_pct,
            max_charge_power_kw=storage.max_charge_power_kw,
            max_discharge_power_kw=storage.max_discharge_power_kw,
            charge_efficiency_pct=storage.charge_efficiency_pct,
            discharge_efficiency_pct=storage.discharge_efficiency_pct,
            hourly_loss_pct=storage.hourly_loss_pct,
            operating_temp_c=storage.operating_temp_c,
            coordinates=CoordinatesData(**storage.coordinates),
        ),
        orc_config=ORCConfigurationData(
            id=orc.id,
            name=orc.name,
            working_fluid=orc.working_fluid,
            min_input_temp_c=orc.min_input_temp_c,
            nominal_input_temp_c=orc.nominal_input_temp_c,
            min_thermal_input_kw=orc.min_thermal_input_kw,
            max_thermal_input_kw=orc.max_thermal_input_kw,
            electrical_efficiency_pct=orc.electrical_efficiency_pct,
            parasitic_load_pct=orc.parasitic_load_pct,
            coordinates=CoordinatesData(**orc.coordinates),
            is_enabled=orc.is_enabled,
        ),
        settings=SimulationSettingsData(**payload.settings.model_dump()),
        ai_allocations=None,
        include_visualization=payload.include_visualization,
    )

    try:
        engine_result = run_simulation(engine_input)
    except NotImplementedError as exc:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail={"error_code": "SIMULATION_ENGINE_NOT_IMPLEMENTED", "message": str(exc)},
        ) from exc

    result = SimulationResult.model_validate(engine_result, from_attributes=True)
    run_record = SimulationRunModel(
        id=result.simulation_id,
        name=result.scenario_name,
        status=result.status,
        optimization_mode=result.settings.optimization_mode,
        duration_hours=result.settings.duration_hours,
        time_step_hours=result.settings.timestep_hours,
        result_payload=result.model_dump(mode="json"),
    )
    db.add(run_record)
    db.commit()
    return result


def get_simulation_service(db: Session, simulation_id: UUID) -> SimulationResult:
    run_record = db.get(SimulationRunModel, simulation_id)
    if not run_record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error_code": "SIMULATION_NOT_FOUND", "message": f"Simulation {simulation_id} not found."},
        )
    return SimulationResult.model_validate(run_record.result_payload)


def compare_simulations_service(db: Session, payload: SimulationCompareRequest) -> SimulationCompareResult:
    baseline = get_simulation_service(db, payload.baseline_simulation_id)
    candidate = get_simulation_service(db, payload.candidate_simulation_id)

    b_sum = baseline.summary
    c_sum = candidate.summary
    return SimulationCompareResult(
        baseline_id=baseline.id,
        candidate_id=candidate.id,
        heat_recovered_delta_kwh=c_sum.total_heat_recovered_kwh - b_sum.total_heat_recovered_kwh,
        electricity_delta_kwh=c_sum.total_electricity_generated_kwh - b_sum.total_electricity_generated_kwh,
        co2_savings_delta_kg=c_sum.co2_savings_kg - b_sum.co2_savings_kg,
        cost_savings_delta_usd=c_sum.cost_savings_usd - b_sum.cost_savings_usd,
        efficiency_delta_pct=c_sum.system_efficiency_pct - b_sum.system_efficiency_pct,
    )


def simulate_storage_service(db: Session, payload: StorageSimulateRequest) -> StorageSimulateResult:
    storage = _get_storage_or_404(db)
    try:
        from thermalbank_engine.contracts import StorageConfigurationData
        from thermalbank_engine.storage import simulate_storage
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"error_code": "SIMULATION_ENGINE_UNAVAILABLE", "message": f"Simulation engine import failed: {exc}"},
        ) from exc

    cfg = StorageConfigurationData(
        id=str(storage.id),
        name=storage.name,
        medium=storage.medium,
        capacity_kwh=storage.capacity_kwh,
        initial_energy_kwh=storage.initial_energy_kwh,
        min_soc_pct=storage.min_soc_pct,
        max_soc_pct=storage.max_soc_pct,
        max_charge_power_kw=storage.max_charge_power_kw,
        max_discharge_power_kw=storage.max_discharge_power_kw,
        charge_efficiency_pct=storage.charge_efficiency_pct,
        discharge_efficiency_pct=storage.discharge_efficiency_pct,
        hourly_loss_pct=storage.hourly_loss_pct,
        operating_temp_c=storage.operating_temp_c,
        coordinates=storage.coordinates,
    )
    try:
        summary, soc_series_pct, stored_energy_series_kwh = simulate_storage(
            storage_config=cfg,
            timestep_hours=payload.timestep_hours,
            charge_power_profile_kw=payload.charge_power_profile_kw,
            discharge_power_profile_kw=payload.discharge_power_profile_kw,
        )
    except NotImplementedError as exc:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail={"error_code": "STORAGE_SIMULATION_NOT_IMPLEMENTED", "message": str(exc)},
        ) from exc

    return StorageSimulateResult(
        storage_config=StorageConfiguration.model_validate(storage, from_attributes=True),
        summary=summary,
        soc_series_pct=soc_series_pct,
        stored_energy_series_kwh=stored_energy_series_kwh,
    )


def simulate_orc_service(db: Session, payload: ORCSimulateRequest) -> ORCSimulateResult:
    orc = _get_orc_or_404(db)
    try:
        from thermalbank_engine.contracts import ORCConfigurationData
        from thermalbank_engine.orc import simulate_orc
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"error_code": "SIMULATION_ENGINE_UNAVAILABLE", "message": f"Simulation engine import failed: {exc}"},
        ) from exc

    cfg = ORCConfigurationData(
        id=str(orc.id),
        name=orc.name,
        working_fluid=orc.working_fluid,
        min_input_temp_c=orc.min_input_temp_c,
        nominal_input_temp_c=orc.nominal_input_temp_c,
        min_thermal_input_kw=orc.min_thermal_input_kw,
        max_thermal_input_kw=orc.max_thermal_input_kw,
        electrical_efficiency_pct=orc.electrical_efficiency_pct,
        parasitic_load_pct=orc.parasitic_load_pct,
        cooling_temp_c=orc.cooling_temp_c,
        coordinates=orc.coordinates,
        is_active=orc.is_enabled,
    )
    try:
        summary = simulate_orc(
            orc_config=cfg,
            thermal_input_kw=payload.thermal_input_kw,
            source_temp_c=payload.source_temp_c,
            duration_hours=payload.duration_hours,
            ambient_temp_c=payload.ambient_temp_c,
        )
    except NotImplementedError as exc:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail={"error_code": "ORC_SIMULATION_NOT_IMPLEMENTED", "message": str(exc)},
        ) from exc

    return ORCSimulateResult(
        orc_config=ORCConfiguration.model_validate(orc, from_attributes=True),
        summary=summary,
    )
