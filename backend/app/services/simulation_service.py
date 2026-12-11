"""Simulation, Storage, and ORC service layer (delegates physics to simulation-engine)."""

from __future__ import annotations

import dataclasses
import math
import sys
from pathlib import Path
from uuid import UUID, uuid4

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
    SimulationCompareDelta,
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


def _invalid_db_error(entity: str, entity_id: object, reason: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail={
            "error_code": "INVALID_DATABASE_DATA",
            "message": f"Invalid database record for {entity} ({entity_id}): {reason}",
        },
    )


def _finite_float(value: object, field_name: str, entity: str, entity_id: object) -> float:
    try:
        parsed = float(value)  # type: ignore[arg-type]
    except (TypeError, ValueError) as exc:
        raise _invalid_db_error(entity, entity_id, f"field '{field_name}' must be numeric") from exc
    if not math.isfinite(parsed):
        raise _invalid_db_error(entity, entity_id, f"field '{field_name}' must be finite")
    return parsed


def _to_coords_data(
    coords: dict | object,
    CoordinatesData: type,
    entity: str = "entity",
    entity_id: object = "",
):
    if coords is None:
        raise _invalid_db_error(entity, entity_id, "missing coordinates")
    if isinstance(coords, dict):
        for axis in ("x_m", "y_m", "z_m"):
            if axis not in coords or coords[axis] is None:
                raise _invalid_db_error(entity, entity_id, f"missing coordinate '{axis}'")
        return CoordinatesData(
            x_m=_finite_float(coords["x_m"], "coordinates.x_m", entity, entity_id),
            y_m=_finite_float(coords["y_m"], "coordinates.y_m", entity, entity_id),
            z_m=_finite_float(coords["z_m"], "coordinates.z_m", entity, entity_id),
            latitude=coords.get("latitude"),
            longitude=coords.get("longitude"),
        )
    try:
        return CoordinatesData(
            x_m=_finite_float(coords.x_m, "coordinates.x_m", entity, entity_id),
            y_m=_finite_float(coords.y_m, "coordinates.y_m", entity, entity_id),
            z_m=_finite_float(coords.z_m, "coordinates.z_m", entity, entity_id),
            latitude=getattr(coords, "latitude", None),
            longitude=getattr(coords, "longitude", None),
        )
    except AttributeError as exc:
        raise _invalid_db_error(entity, entity_id, "invalid coordinates structure") from exc


def _to_operating_schedule(schedule: object, OperatingScheduleData: type, factory_id: object):
    if not isinstance(schedule, dict):
        raise _invalid_db_error("factory", factory_id, "missing or malformed operating_schedule")
    required = ("start_hour", "end_hour", "days_per_week", "capacity_factor")
    for key in required:
        if key not in schedule or schedule[key] is None:
            raise _invalid_db_error("factory", factory_id, f"missing operating_schedule.{key}")
    try:
        start_hour = int(schedule["start_hour"])
        end_hour = int(schedule["end_hour"])
        days_per_week = int(schedule["days_per_week"])
    except (TypeError, ValueError) as exc:
        raise _invalid_db_error("factory", factory_id, "operating_schedule hours/days must be integers") from exc
    capacity_factor = _finite_float(
        schedule["capacity_factor"],
        "operating_schedule.capacity_factor",
        "factory",
        factory_id,
    )
    if not (0 <= start_hour < end_hour <= 24):
        raise _invalid_db_error("factory", factory_id, "operating_schedule requires 0 <= start_hour < end_hour <= 24")
    if not (1 <= days_per_week <= 7):
        raise _invalid_db_error("factory", factory_id, "operating_schedule requires 1 <= days_per_week <= 7")
    if not (0.0 <= capacity_factor <= 1.0):
        raise _invalid_db_error("factory", factory_id, "operating_schedule requires 0 <= capacity_factor <= 1")
    return OperatingScheduleData(
        start_hour=start_hour,
        end_hour=end_hour,
        days_per_week=days_per_week,
        capacity_factor=capacity_factor,
    )


def _to_storage_data(storage: StorageConfigModel | StorageConfiguration, contracts_mod):
    entity_id = storage.id
    capacity_kwh = _finite_float(storage.capacity_kwh, "capacity_kwh", "storage", entity_id)
    initial_energy_kwh = _finite_float(storage.initial_energy_kwh, "initial_energy_kwh", "storage", entity_id)
    min_soc_pct = _finite_float(storage.min_soc_pct, "min_soc_pct", "storage", entity_id)
    max_soc_pct = _finite_float(storage.max_soc_pct, "max_soc_pct", "storage", entity_id)
    max_charge_power_kw = _finite_float(storage.max_charge_power_kw, "max_charge_power_kw", "storage", entity_id)
    max_discharge_power_kw = _finite_float(storage.max_discharge_power_kw, "max_discharge_power_kw", "storage", entity_id)
    charge_efficiency_pct = _finite_float(storage.charge_efficiency_pct, "charge_efficiency_pct", "storage", entity_id)
    discharge_efficiency_pct = _finite_float(storage.discharge_efficiency_pct, "discharge_efficiency_pct", "storage", entity_id)
    hourly_loss_pct = _finite_float(storage.hourly_loss_pct, "hourly_loss_pct", "storage", entity_id)
    operating_temp_c = _finite_float(storage.operating_temp_c, "operating_temp_c", "storage", entity_id)

    if capacity_kwh <= 0.0:
        raise _invalid_db_error("storage", entity_id, "capacity_kwh must be > 0")
    if not (0.0 <= initial_energy_kwh <= capacity_kwh):
        raise _invalid_db_error("storage", entity_id, "initial_energy_kwh must be within [0, capacity_kwh]")
    if not (0.0 <= min_soc_pct < max_soc_pct <= 100.0):
        raise _invalid_db_error("storage", entity_id, "requires 0 <= min_soc_pct < max_soc_pct <= 100")
    if max_charge_power_kw < 0.0 or max_discharge_power_kw < 0.0:
        raise _invalid_db_error("storage", entity_id, "charge/discharge power limits must be >= 0")
    if not (0.0 < charge_efficiency_pct <= 100.0 and 0.0 < discharge_efficiency_pct <= 100.0):
        raise _invalid_db_error("storage", entity_id, "efficiencies must be within (0, 100]")
    if not (0.0 <= hourly_loss_pct <= 100.0):
        raise _invalid_db_error("storage", entity_id, "hourly_loss_pct must be within [0, 100]")

    return contracts_mod.StorageConfigurationData(
        id=storage.id if isinstance(storage.id, UUID) else UUID(str(storage.id)),
        name=storage.name,
        medium=storage.medium.value if hasattr(storage.medium, "value") else storage.medium,
        capacity_kwh=capacity_kwh,
        initial_energy_kwh=initial_energy_kwh,
        min_soc_pct=min_soc_pct,
        max_soc_pct=max_soc_pct,
        max_charge_power_kw=max_charge_power_kw,
        max_discharge_power_kw=max_discharge_power_kw,
        charge_efficiency_pct=charge_efficiency_pct,
        discharge_efficiency_pct=discharge_efficiency_pct,
        hourly_loss_pct=hourly_loss_pct,
        operating_temp_c=operating_temp_c,
        coordinates=_to_coords_data(storage.coordinates, contracts_mod.CoordinatesData, "storage", entity_id),
    )


def _to_orc_data(orc: ORCConfigModel | ORCConfiguration, contracts_mod):
    entity_id = orc.id
    min_input_temp_c = _finite_float(orc.min_input_temp_c, "min_input_temp_c", "orc", entity_id)
    nominal_input_temp_c = _finite_float(orc.nominal_input_temp_c, "nominal_input_temp_c", "orc", entity_id)
    min_thermal_input_kw = _finite_float(orc.min_thermal_input_kw, "min_thermal_input_kw", "orc", entity_id)
    max_thermal_input_kw = _finite_float(orc.max_thermal_input_kw, "max_thermal_input_kw", "orc", entity_id)
    electrical_efficiency_pct = _finite_float(orc.electrical_efficiency_pct, "electrical_efficiency_pct", "orc", entity_id)
    parasitic_load_pct = _finite_float(orc.parasitic_load_pct, "parasitic_load_pct", "orc", entity_id)

    if min_input_temp_c > nominal_input_temp_c:
        raise _invalid_db_error("orc", entity_id, "min_input_temp_c cannot exceed nominal_input_temp_c")
    if min_thermal_input_kw < 0.0 or max_thermal_input_kw < min_thermal_input_kw:
        raise _invalid_db_error("orc", entity_id, "requires 0 <= min_thermal_input_kw <= max_thermal_input_kw")
    if not (0.0 < electrical_efficiency_pct <= 100.0):
        raise _invalid_db_error("orc", entity_id, "electrical_efficiency_pct must be within (0, 100]")
    if not (0.0 <= parasitic_load_pct < 100.0):
        raise _invalid_db_error("orc", entity_id, "parasitic_load_pct must be within [0, 100)")

    return contracts_mod.ORCConfigurationData(
        id=orc.id if isinstance(orc.id, UUID) else UUID(str(orc.id)),
        name=orc.name,
        working_fluid=orc.working_fluid.value if hasattr(orc.working_fluid, "value") else orc.working_fluid,
        min_input_temp_c=min_input_temp_c,
        nominal_input_temp_c=nominal_input_temp_c,
        min_thermal_input_kw=min_thermal_input_kw,
        max_thermal_input_kw=max_thermal_input_kw,
        electrical_efficiency_pct=electrical_efficiency_pct,
        parasitic_load_pct=parasitic_load_pct,
        is_enabled=bool(orc.is_enabled),
        coordinates=_to_coords_data(orc.coordinates, contracts_mod.CoordinatesData, "orc", entity_id),
    )


def run_simulation_service(db: Session, payload: SimulationRequest) -> SimulationResult:
    """Load active entities from DB, delegate to thermalbank_engine.simulation.run_simulation, and persist result."""
    try:
        from thermalbank_engine import contracts as engine_contracts
        from thermalbank_engine.simulation import run_simulation
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"error_code": "SIMULATION_ENGINE_UNAVAILABLE", "message": f"Simulation engine import failed: {exc}"},
        ) from exc

    factory_stmt = select(FactoryModel).where(FactoryModel.is_active.is_(True))
    if payload.factory_ids is not None:
        if len(payload.factory_ids) == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "error_code": "NO_FACTORIES_SELECTED",
                    "message": "At least one factory_id must be provided when factory_ids is set.",
                },
            )
        factory_stmt = factory_stmt.where(FactoryModel.id.in_(payload.factory_ids))
    factories = db.scalars(factory_stmt).all()
    selected_factory_ids = {f.id for f in factories}
    if payload.factory_ids is not None:
        missing_ids = [str(fid) for fid in payload.factory_ids if fid not in selected_factory_ids]
        if missing_ids:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={
                    "error_code": "FACTORIES_NOT_FOUND",
                    "message": f"Active factory records not found for IDs: {', '.join(missing_ids)}",
                },
            )
    if not factories:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error_code": "NO_ACTIVE_FACTORIES",
                "message": "No active factories found in database.",
            },
        )

    sources = db.scalars(
        select(HeatSourceModel).where(
            HeatSourceModel.is_active.is_(True),
            HeatSourceModel.factory_id.in_(selected_factory_ids) if selected_factory_ids else False,
        )
    ).all()
    demands = db.scalars(
        select(HeatDemandModel).where(
            HeatDemandModel.is_active.is_(True),
            HeatDemandModel.factory_id.in_(selected_factory_ids) if selected_factory_ids else False,
        )
    ).all()

    storage_source = payload.storage_override if payload.storage_override is not None else _get_storage_or_404(db)
    orc_source = payload.orc_override if payload.orc_override is not None else _get_orc_or_404(db)

    s_cfg = payload.settings
    max_timesteps = 10_000
    estimated_steps = math.ceil(float(s_cfg.duration_hours) / float(s_cfg.timestep_hours))
    if estimated_steps > max_timesteps:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error_code": "TIMESTEP_LIMIT_EXCEEDED",
                "message": (
                    f"Simulation would generate {estimated_steps} timesteps, exceeding the "
                    f"{max_timesteps}-step limit. Increase timestep_hours or reduce duration_hours."
                ),
            },
        )

    settings_data = engine_contracts.SimulationSettingsData(
        duration_hours=float(s_cfg.duration_hours),
        timestep_hours=float(s_cfg.timestep_hours),
        ambient_temp_c=float(s_cfg.ambient_temp_c),
        internal_reuse_priority_pct=float(s_cfg.internal_reuse_priority_pct),
        pipe_loss_per_100m_pct=float(s_cfg.pipe_loss_per_100m_pct),
        min_temp_approach_c=float(s_cfg.min_temp_approach_c),
        electricity_price_usd_per_kwh=float(s_cfg.electricity_price_usd_per_kwh),
        fuel_price_usd_per_kwh_thermal=float(s_cfg.fuel_price_usd_per_kwh_thermal),
        co2_emission_factor_kg_per_kwh_thermal=float(s_cfg.co2_emission_factor_kg_per_kwh_thermal),
        co2_emission_factor_kg_per_kwh_electric=float(s_cfg.co2_emission_factor_kg_per_kwh_electric),
        optimization_mode=s_cfg.optimization_mode.value,
    )

    ai_allocations_data = None
    if payload.ai_allocations:
        ai_allocations_data = [
            engine_contracts.HeatAllocationData(
                id=a.id,
                source_id=a.source_id,
                source_factory_id=a.source_factory_id,
                target_type=a.target_type.value,
                target_id=a.target_id,
                target_factory_id=a.target_factory_id,
                allocated_power_kw=float(a.allocated_power_kw),
                allocated_energy_kwh=float(a.allocated_energy_kwh),
                source_temp_c=float(a.source_temp_c),
                delivered_temp_c=float(a.delivered_temp_c),
                transfer_loss_kw=float(a.transfer_loss_kw),
                distance_m=float(a.distance_m),
                priority_score=float(a.priority_score),
            )
            for a in payload.ai_allocations
        ]
    elif s_cfg.optimization_mode.value != "rule_based":
        objective_map = {
            "cost_minimization": "maximize_savings",
            "co2_minimization": "minimize_co2",
            "exergy_maximization": "maximize_heat_recovery",
        }
        ai_objective = objective_map.get(s_cfg.optimization_mode.value)
        resolved_ai_allocs: list | None = None
        if ai_objective is not None:
            try:
                ai_engine_dir = str(_REPO_ROOT / "ai-engine")
                if ai_engine_dir not in sys.path:
                    sys.path.insert(0, ai_engine_dir)
                from contracts import (
                    FactoryData as AIFactoryData,
                    HeatDemandData as AIHeatDemandData,
                    HeatSourceData as AIHeatSourceData,
                )
                from optimization import optimize_heat_allocation

                ai_factories = [
                    AIFactoryData(
                        id=f.id,
                        name=f.name,
                        factory_type=f.factory_type,
                        role=f.role,
                        coordinates=f.coordinates,
                        is_active=f.is_active,
                    )
                    for f in factories
                ]
                ai_sources = [
                    AIHeatSourceData(
                        id=s.id,
                        factory_id=s.factory_id,
                        name=s.name,
                        source_type=s.source_type,
                        thermal_power_kw=float(s.thermal_power_kw),
                        recoverable_power_kw=float(s.recoverable_power_kw),
                        temperature_c=float(s.temperature_c),
                        min_recoverable_temp_c=float(s.min_recoverable_temp_c),
                        availability_factor=float(s.availability_factor),
                        is_active=s.is_active,
                    )
                    for s in sources
                ]
                ai_demands = [
                    AIHeatDemandData(
                        id=d.id,
                        factory_id=d.factory_id,
                        name=d.name,
                        process_type=d.process_type,
                        required_power_kw=float(d.required_power_kw),
                        required_temperature_c=float(d.required_temperature_c),
                        max_temperature_c=float(d.max_temperature_c) if d.max_temperature_c is not None else None,
                        priority=int(d.priority),
                        flexible=bool(d.flexible),
                        is_active=d.is_active,
                    )
                    for d in demands
                ]
                storage_dict = (
                    {
                        "id": str(storage_source.id),
                        "name": storage_source.name,
                        "medium": storage_source.medium.value if hasattr(storage_source.medium, "value") else storage_source.medium,
                        "capacity_kwh": float(storage_source.capacity_kwh),
                        "operating_temp_c": float(storage_source.operating_temp_c),
                        "max_charge_power_kw": float(storage_source.max_charge_power_kw),
                        "max_discharge_power_kw": float(storage_source.max_discharge_power_kw),
                    }
                    if storage_source
                    else {}
                )
                orc_dict = (
                    {
                        "id": str(orc_source.id),
                        "name": orc_source.name,
                        "min_input_temp_c": float(orc_source.min_input_temp_c),
                        "min_thermal_input_kw": float(orc_source.min_thermal_input_kw),
                        "max_thermal_input_kw": float(orc_source.max_thermal_input_kw),
                        "electrical_efficiency_pct": float(orc_source.electrical_efficiency_pct),
                    }
                    if orc_source
                    else {}
                )
                ai_opt_res = optimize_heat_allocation(
                    factories=ai_factories,
                    heat_sources=ai_sources,
                    heat_demands=ai_demands,
                    storage_config=storage_dict,
                    orc_config=orc_dict,
                    settings=s_cfg.model_dump(mode="json"),
                    objective=ai_objective,  # type: ignore[arg-type]
                )
                if ai_opt_res.solver_status != "fallback_heuristic" and ai_opt_res.allocations:
                    resolved_ai_allocs = [
                        engine_contracts.HeatAllocationData(
                            id=a.id,
                            source_id=a.source_id,
                            source_factory_id=a.source_factory_id,
                            target_type=a.target_type,
                            target_id=a.target_id,
                            target_factory_id=a.target_factory_id,
                            allocated_power_kw=float(a.allocated_power_kw),
                            allocated_energy_kwh=float(a.allocated_energy_kwh),
                            source_temp_c=float(a.source_temp_c),
                            delivered_temp_c=float(a.delivered_temp_c),
                            transfer_loss_kw=float(a.transfer_loss_kw),
                            distance_m=float(a.distance_m),
                            priority_score=float(a.priority_score),
                        )
                        for a in ai_opt_res.allocations
                    ]
            except Exception:
                resolved_ai_allocs = None

        if resolved_ai_allocs is not None:
            ai_allocations_data = resolved_ai_allocs
        else:
            # Never mislabel rule-based fallback results as AI-generated
            settings_data = dataclasses.replace(settings_data, optimization_mode="rule_based")

    factory_data_list = [
        engine_contracts.FactoryData(
            id=f.id,
            name=f.name,
            factory_type=f.factory_type,
            role=f.role,
            coordinates=_to_coords_data(f.coordinates, engine_contracts.CoordinatesData, "factory", f.id),
            operating_schedule=_to_operating_schedule(
                f.operating_schedule,
                engine_contracts.OperatingScheduleData,
                f.id,
            ),
            is_active=f.is_active,
        )
        for f in factories
    ]

    heat_source_data_list = []
    for s in sources:
        thermal_power_kw = _finite_float(s.thermal_power_kw, "thermal_power_kw", "heat_source", s.id)
        recoverable_power_kw = _finite_float(s.recoverable_power_kw, "recoverable_power_kw", "heat_source", s.id)
        temperature_c = _finite_float(s.temperature_c, "temperature_c", "heat_source", s.id)
        min_recoverable_temp_c = _finite_float(s.min_recoverable_temp_c, "min_recoverable_temp_c", "heat_source", s.id)
        availability_factor = _finite_float(s.availability_factor, "availability_factor", "heat_source", s.id)
        if thermal_power_kw < 0.0 or recoverable_power_kw < 0.0:
            raise _invalid_db_error("heat_source", s.id, "thermal_power_kw and recoverable_power_kw must be >= 0")
        if recoverable_power_kw > thermal_power_kw:
            raise _invalid_db_error("heat_source", s.id, "recoverable_power_kw cannot exceed thermal_power_kw")
        if min_recoverable_temp_c > temperature_c or (recoverable_power_kw > 0.0 and min_recoverable_temp_c >= temperature_c):
            raise _invalid_db_error("heat_source", s.id, "min_recoverable_temp_c must be below temperature_c")
        if not (0.0 <= availability_factor <= 1.0):
            raise _invalid_db_error("heat_source", s.id, "availability_factor must be within [0, 1]")
        heat_source_data_list.append(
            engine_contracts.HeatSourceData(
                id=s.id,
                factory_id=s.factory_id,
                name=s.name,
                source_type=s.source_type,
                thermal_power_kw=thermal_power_kw,
                recoverable_power_kw=recoverable_power_kw,
                temperature_c=temperature_c,
                min_recoverable_temp_c=min_recoverable_temp_c,
                availability_factor=availability_factor,
                is_active=s.is_active,
            )
        )

    heat_demand_data_list = []
    for d in demands:
        required_power_kw = _finite_float(d.required_power_kw, "required_power_kw", "heat_demand", d.id)
        required_temperature_c = _finite_float(d.required_temperature_c, "required_temperature_c", "heat_demand", d.id)
        max_temperature_c = (
            _finite_float(d.max_temperature_c, "max_temperature_c", "heat_demand", d.id)
            if d.max_temperature_c is not None
            else None
        )
        if required_power_kw < 0.0:
            raise _invalid_db_error("heat_demand", d.id, "required_power_kw must be >= 0")
        if max_temperature_c is not None and max_temperature_c < required_temperature_c:
            raise _invalid_db_error("heat_demand", d.id, "max_temperature_c cannot be below required_temperature_c")
        if int(d.priority) < 1:
            raise _invalid_db_error("heat_demand", d.id, "priority must be >= 1")
        heat_demand_data_list.append(
            engine_contracts.HeatDemandData(
                id=d.id,
                factory_id=d.factory_id,
                name=d.name,
                process_type=d.process_type,
                required_power_kw=required_power_kw,
                required_temperature_c=required_temperature_c,
                max_temperature_c=max_temperature_c,
                priority=int(d.priority),
                flexible=bool(d.flexible),
                is_active=d.is_active,
            )
        )

    engine_input = engine_contracts.SimulationEngineInput(
        simulation_id=uuid4(),
        scenario_name=payload.scenario_name,
        factories=factory_data_list,
        heat_sources=heat_source_data_list,
        heat_demands=heat_demand_data_list,
        storage_config=_to_storage_data(storage_source, engine_contracts),
        orc_config=_to_orc_data(orc_source, engine_contracts),
        settings=settings_data,
        ai_allocations=ai_allocations_data,
        include_visualization=payload.include_visualization,
    )

    try:
        engine_result = run_simulation(engine_input)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error_code": "SIMULATION_CONSTRAINT_ERROR", "message": str(exc)},
        ) from exc

    result = SimulationResult.model_validate(dataclasses.asdict(engine_result))
    run_record = SimulationRunModel(
        id=result.simulation_id,
        name=result.scenario_name,
        status=result.status,
        optimization_mode=result.settings.optimization_mode.value,
        duration_hours=int(round(result.settings.duration_hours)),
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
    b_eb = baseline.energy_balance
    b_recovered = (
        b_eb.internal_reuse_kwh
        + b_eb.transferred_heat_delivered_kwh
        + b_eb.storage_charged_kwh
        + b_eb.orc_thermal_input_kwh
    )

    comparisons: list[SimulationCompareDelta] = []
    for candidate_id in payload.candidate_simulation_ids:
        cand = get_simulation_service(db, candidate_id)
        c_eb = cand.energy_balance
        c_recovered = (
            c_eb.internal_reuse_kwh
            + c_eb.transferred_heat_delivered_kwh
            + c_eb.storage_charged_kwh
            + c_eb.orc_thermal_input_kwh
        )
        comparisons.append(
            SimulationCompareDelta(
                simulation_id=cand.simulation_id,
                scenario_name=cand.scenario_name,
                recovered_heat_delta_kwh=c_recovered - b_recovered,
                electricity_delta_kwh=c_eb.electricity_generated_kwh - b_eb.electricity_generated_kwh,
                savings_delta_usd=c_eb.energy_savings_usd - b_eb.energy_savings_usd,
                co2_avoided_delta_kg=c_eb.co2_avoided_kg - b_eb.co2_avoided_kg,
            )
        )

    return SimulationCompareResult(baseline=baseline, comparisons=comparisons)


def simulate_storage_service(db: Session, payload: StorageSimulateRequest) -> StorageSimulateResult:
    try:
        from thermalbank_engine import contracts as engine_contracts
        from thermalbank_engine.storage import simulate_storage
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"error_code": "SIMULATION_ENGINE_UNAVAILABLE", "message": f"Simulation engine import failed: {exc}"},
        ) from exc

    storage_source = payload.storage_override if payload.storage_override is not None else _get_storage_or_404(db)
    cfg = _to_storage_data(storage_source, engine_contracts)
    try:
        summary, soc_series_pct, energy_series_kwh = simulate_storage(
            storage_config=cfg,
            timestep_hours=float(payload.timestep_hours),
            charge_power_profile_kw=payload.charge_power_profile_kw,
            discharge_power_profile_kw=payload.discharge_power_profile_kw,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error_code": "STORAGE_SIMULATION_INVALID", "message": str(exc)},
        ) from exc

    return StorageSimulateResult.model_validate(
        {
            "summary": dataclasses.asdict(summary),
            "soc_series_pct": soc_series_pct,
            "energy_series_kwh": energy_series_kwh,
        }
    )


def simulate_orc_service(db: Session, payload: ORCSimulateRequest) -> ORCSimulateResult:
    try:
        from thermalbank_engine import contracts as engine_contracts
        from thermalbank_engine.orc import simulate_orc_detailed
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"error_code": "SIMULATION_ENGINE_UNAVAILABLE", "message": f"Simulation engine import failed: {exc}"},
        ) from exc

    orc_source = payload.orc_override if payload.orc_override is not None else _get_orc_or_404(db)
    cfg = _to_orc_data(orc_source, engine_contracts)
    outcome = simulate_orc_detailed(
        orc_config=cfg,
        thermal_input_kw=float(payload.thermal_input_kw),
        source_temp_c=float(payload.source_temp_c),
        duration_hours=float(payload.duration_hours),
        ambient_temp_c=float(payload.ambient_temp_c),
    )

    return ORCSimulateResult(
        operating_status=outcome.summary.operating_status,
        gross_electricity_kwh=outcome.gross_electricity_kwh,
        parasitic_loss_kwh=outcome.parasitic_loss_kwh,
        net_electricity_kwh=outcome.summary.net_electricity_kwh,
        rejected_heat_kwh=outcome.summary.rejected_heat_kwh,
        effective_efficiency_pct=outcome.summary.average_efficiency_pct,
    )
