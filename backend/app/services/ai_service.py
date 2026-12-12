"""AI service layer (delegates matching, optimization, forecasting, and recommendations to ai-engine)."""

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
    AIForecastRequest,
    AIMatchRequest,
    AIMatchResult,
    AIOptimizeRequest,
    AIOptimizeResult,
    ForecastResult,
    Recommendation,
    RecommendationCategory,
)

_REPO_ROOT = Path(__file__).resolve().parents[3]
_AI_ENGINE_DIR = str(_REPO_ROOT / "ai-engine")
if _AI_ENGINE_DIR not in sys.path:
    sys.path.insert(0, _AI_ENGINE_DIR)


def _load_active_entities(db: Session, factory_ids: list[UUID] | None = None):
    from contracts import FactoryData, HeatDemandData, HeatSourceData

    f_stmt = select(FactoryModel).where(FactoryModel.is_active.is_(True))
    if factory_ids:
        f_stmt = f_stmt.where(FactoryModel.id.in_(factory_ids))
    f_rows = db.scalars(f_stmt).all()
    active_f_ids = {f.id for f in f_rows}

    factories = [
        FactoryData(
            id=f.id,
            name=f.name,
            factory_type=f.factory_type,
            role=f.role,
            coordinates=f.coordinates,
            is_active=f.is_active,
        )
        for f in f_rows
    ]

    s_rows = db.scalars(select(HeatSourceModel).where(HeatSourceModel.is_active.is_(True))).all()
    sources = [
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
        for s in s_rows
        if not factory_ids or s.factory_id in active_f_ids
    ]

    d_rows = db.scalars(select(HeatDemandModel).where(HeatDemandModel.is_active.is_(True))).all()
    demands = [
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
        for d in d_rows
        if not factory_ids or d.factory_id in active_f_ids
    ]

    storage = db.scalar(select(StorageConfigModel).limit(1))
    orc = db.scalar(select(ORCConfigModel).limit(1))
    storage_dict = (
        {
            "id": str(storage.id),
            "name": storage.name,
            "medium": storage.medium,
            "capacity_kwh": storage.capacity_kwh,
            "operating_temp_c": storage.operating_temp_c,
            "max_charge_power_kw": storage.max_charge_power_kw,
            "max_discharge_power_kw": storage.max_discharge_power_kw,
        }
        if storage
        else {}
    )
    orc_dict = (
        {
            "id": str(orc.id),
            "name": orc.name,
            "min_input_temp_c": orc.min_input_temp_c,
            "min_thermal_input_kw": orc.min_thermal_input_kw,
            "max_thermal_input_kw": orc.max_thermal_input_kw,
            "electrical_efficiency_pct": orc.electrical_efficiency_pct,
        }
        if orc
        else {}
    )
    return factories, sources, demands, storage_dict, orc_dict


def match_heat_service(db: Session, payload: AIMatchRequest) -> AIMatchResult:
    try:
        from matching import match_heat_sources_and_demands
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"error_code": "AI_ENGINE_UNAVAILABLE", "message": f"AI engine import failed: {exc}"},
        ) from exc

    factories, sources, demands, _, _ = _load_active_entities(db, payload.factory_ids)
    try:
        result = match_heat_sources_and_demands(
            factories=factories,
            heat_sources=sources,
            heat_demands=demands,
            min_temp_approach_c=payload.min_temp_approach_c,
            max_distance_m=payload.max_distance_m,
            pipe_loss_per_100m_pct=payload.pipe_loss_per_100m_pct,
        )
    except NotImplementedError as exc:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail={"error_code": "AI_MATCHING_NOT_IMPLEMENTED", "message": str(exc)},
        ) from exc
    return AIMatchResult.model_validate(result, from_attributes=True)


def optimize_allocation_service(db: Session, payload: AIOptimizeRequest) -> AIOptimizeResult:
    try:
        from optimization import optimize_heat_allocation
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"error_code": "AI_ENGINE_UNAVAILABLE", "message": f"AI engine import failed: {exc}"},
        ) from exc

    factories, sources, demands, storage, orc = _load_active_entities(db, payload.factory_ids)
    try:
        result = optimize_heat_allocation(
            factories=factories,
            heat_sources=sources,
            heat_demands=demands,
            storage_config=storage,
            orc_config=orc,
            settings=payload.simulation_settings.model_dump(mode="json"),
            objective=payload.objective,
        )
    except NotImplementedError as exc:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail={"error_code": "AI_OPTIMIZATION_NOT_IMPLEMENTED", "message": str(exc)},
        ) from exc
    return AIOptimizeResult.model_validate(result, from_attributes=True)


def forecast_heat_demand_service(db: Session, payload: AIForecastRequest) -> ForecastResult:
    try:
        from forecasting import forecast_heat_demand
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"error_code": "AI_ENGINE_UNAVAILABLE", "message": f"AI engine import failed: {exc}"},
        ) from exc

    factories, _, demands, _, _ = _load_active_entities(db, [payload.factory_id])
    if not factories:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error_code": "FACTORY_NOT_FOUND", "message": f"Factory {payload.factory_id} not found."},
        )
    try:
        result = forecast_heat_demand(
            factory=factories[0],
            demands=demands,
            horizon_hours=payload.horizon_hours,
            demand_id=payload.demand_id,
        )
    except NotImplementedError as exc:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail={"error_code": "AI_FORECAST_NOT_IMPLEMENTED", "message": str(exc)},
        ) from exc
    return ForecastResult.model_validate(result, from_attributes=True)


def list_recommendations_service(
    db: Session,
    simulation_id: UUID | None = None,
    category: RecommendationCategory | None = None,
) -> list[Recommendation]:
    try:
        from recommendations import generate_recommendations
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"error_code": "AI_ENGINE_UNAVAILABLE", "message": f"AI engine import failed: {exc}"},
        ) from exc

    sim_payload = None
    if simulation_id is not None:
        run_record = db.get(SimulationRunModel, simulation_id)
        if not run_record:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"error_code": "SIMULATION_NOT_FOUND", "message": f"Simulation {simulation_id} not found."},
            )
        sim_payload = run_record.result_payload

    factories, sources, demands, _, _ = _load_active_entities(db)
    try:
        recs = generate_recommendations(
            factories=factories,
            heat_sources=sources,
            heat_demands=demands,
            simulation_result=sim_payload,
            category_filter=category,
        )
    except NotImplementedError as exc:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail={"error_code": "AI_RECOMMENDATIONS_NOT_IMPLEMENTED", "message": str(exc)},
        ) from exc
    return [Recommendation.model_validate(r, from_attributes=True) for r in recs]
