"""API v1 router (owned by Member 2).

All endpoints mirror shared/contracts/openapi.yaml under prefix /api/v1.
Implements persistence and delegates physics/AI to simulation-engine & ai-engine.
"""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.domain import (
    FactoryModel,
    HeatDemandModel,
    HeatSourceModel,
    ORCConfigModel,
    StorageConfigModel,
)
from app.schemas.domain import (
    AIForecastRequest,
    AIMatchRequest,
    AIMatchResult,
    AIOptimizeRequest,
    AIOptimizeResult,
    Factory,
    FactoryCreate,
    FactoryType,
    FactoryUpdate,
    ForecastResult,
    HeatDemand,
    HeatDemandCreate,
    HeatDemandUpdate,
    HeatSource,
    HeatSourceCreate,
    HeatSourceUpdate,
    ORCConfiguration,
    ORCConfigurationUpdate,
    ORCSimulateRequest,
    ORCSimulateResult,
    Recommendation,
    RecommendationCategory,
    SimulationCompareRequest,
    SimulationCompareResult,
    SimulationRequest,
    SimulationResult,
    StorageConfiguration,
    StorageConfigurationUpdate,
    StorageSimulateRequest,
    StorageSimulateResult,
)
from app.services.ai_service import (
    forecast_heat_demand_service,
    list_recommendations_service,
    match_heat_service,
    optimize_allocation_service,
)
from app.services.simulation_service import (
    compare_simulations_service,
    get_simulation_service,
    run_simulation_service,
    simulate_orc_service,
    simulate_storage_service,
)

router = APIRouter()


def _validation_error(message: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        detail={"error_code": "VALIDATION_ERROR", "message": message},
    )


def _get_factory_or_404(db: Session, factory_id: UUID) -> FactoryModel:
    factory = db.get(FactoryModel, factory_id)
    if not factory:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error_code": "FACTORY_NOT_FOUND", "message": f"Factory {factory_id} not found."},
        )
    return factory


# ---------------------------------------------------------------------------
# Factories
# ---------------------------------------------------------------------------


@router.get("/factories", response_model=list[Factory], tags=["Factories"])
def list_factories(
    factory_type: FactoryType | None = None,
    is_active: bool | None = None,
    db: Session = Depends(get_db),
) -> list[Factory]:
    stmt = select(FactoryModel)
    if factory_type is not None:
        stmt = stmt.where(FactoryModel.factory_type == factory_type)
    if is_active is not None:
        stmt = stmt.where(FactoryModel.is_active.is_(is_active))
    rows = db.scalars(stmt.order_by(FactoryModel.created_at)).all()
    return [Factory.model_validate(r, from_attributes=True) for r in rows]


@router.get("/factories/{factory_id}", response_model=Factory, tags=["Factories"])
def get_factory(factory_id: UUID, db: Session = Depends(get_db)) -> Factory:
    factory = _get_factory_or_404(db, factory_id)
    return Factory.model_validate(factory, from_attributes=True)


@router.post("/factories", response_model=Factory, status_code=status.HTTP_201_CREATED, tags=["Factories"])
def create_factory(payload: FactoryCreate, db: Session = Depends(get_db)) -> Factory:
    factory = FactoryModel(
        name=payload.name,
        factory_type=payload.factory_type,
        role=payload.role,
        description=payload.description,
        coordinates=payload.coordinates.model_dump(),
        operating_schedule=payload.operating_schedule.model_dump(),
        is_active=payload.is_active,
    )
    db.add(factory)
    db.commit()
    db.refresh(factory)
    return Factory.model_validate(factory, from_attributes=True)


@router.put("/factories/{factory_id}", response_model=Factory, tags=["Factories"])
def update_factory(factory_id: UUID, payload: FactoryUpdate, db: Session = Depends(get_db)) -> Factory:
    factory = _get_factory_or_404(db, factory_id)
    update_data = payload.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        if key in ("coordinates", "operating_schedule") and value is not None:
            setattr(factory, key, value)
        else:
            setattr(factory, key, value)
    db.commit()
    db.refresh(factory)
    return Factory.model_validate(factory, from_attributes=True)


@router.delete("/factories/{factory_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["Factories"])
def delete_factory(factory_id: UUID, db: Session = Depends(get_db)) -> Response:
    factory = _get_factory_or_404(db, factory_id)
    db.delete(factory)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------------------
# Heat Sources
# ---------------------------------------------------------------------------


@router.get("/factories/{factory_id}/heat-sources", response_model=list[HeatSource], tags=["Heat Sources"])
def list_heat_sources(factory_id: UUID, db: Session = Depends(get_db)) -> list[HeatSource]:
    _get_factory_or_404(db, factory_id)
    rows = db.scalars(
        select(HeatSourceModel).where(HeatSourceModel.factory_id == factory_id).order_by(HeatSourceModel.created_at)
    ).all()
    return [HeatSource.model_validate(r, from_attributes=True) for r in rows]


@router.post(
    "/factories/{factory_id}/heat-sources",
    response_model=HeatSource,
    status_code=status.HTTP_201_CREATED,
    tags=["Heat Sources"],
)
def create_heat_source(factory_id: UUID, payload: HeatSourceCreate, db: Session = Depends(get_db)) -> HeatSource:
    _get_factory_or_404(db, factory_id)
    source = HeatSourceModel(factory_id=factory_id, **payload.model_dump())
    db.add(source)
    db.commit()
    db.refresh(source)
    return HeatSource.model_validate(source, from_attributes=True)


@router.put("/heat-sources/{source_id}", response_model=HeatSource, tags=["Heat Sources"])
def update_heat_source(source_id: UUID, payload: HeatSourceUpdate, db: Session = Depends(get_db)) -> HeatSource:
    source = db.get(HeatSourceModel, source_id)
    if not source:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error_code": "HEAT_SOURCE_NOT_FOUND", "message": f"HeatSource {source_id} not found."},
        )
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(source, key, value)
    if source.recoverable_power_kw > source.thermal_power_kw:
        db.rollback()
        raise _validation_error("recoverable_power_kw cannot exceed thermal_power_kw")
    if source.min_recoverable_temp_c >= source.temperature_c:
        db.rollback()
        raise _validation_error("min_recoverable_temp_c must be < temperature_c")
    db.commit()
    db.refresh(source)
    return HeatSource.model_validate(source, from_attributes=True)


@router.delete("/heat-sources/{source_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["Heat Sources"])
def delete_heat_source(source_id: UUID, db: Session = Depends(get_db)) -> Response:
    source = db.get(HeatSourceModel, source_id)
    if not source:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error_code": "HEAT_SOURCE_NOT_FOUND", "message": f"HeatSource {source_id} not found."},
        )
    db.delete(source)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------------------
# Heat Demands
# ---------------------------------------------------------------------------


@router.get("/factories/{factory_id}/heat-demands", response_model=list[HeatDemand], tags=["Heat Demands"])
def list_heat_demands(factory_id: UUID, db: Session = Depends(get_db)) -> list[HeatDemand]:
    _get_factory_or_404(db, factory_id)
    rows = db.scalars(
        select(HeatDemandModel).where(HeatDemandModel.factory_id == factory_id).order_by(HeatDemandModel.created_at)
    ).all()
    return [HeatDemand.model_validate(r, from_attributes=True) for r in rows]


@router.post(
    "/factories/{factory_id}/heat-demands",
    response_model=HeatDemand,
    status_code=status.HTTP_201_CREATED,
    tags=["Heat Demands"],
)
def create_heat_demand(factory_id: UUID, payload: HeatDemandCreate, db: Session = Depends(get_db)) -> HeatDemand:
    _get_factory_or_404(db, factory_id)
    demand = HeatDemandModel(factory_id=factory_id, **payload.model_dump())
    db.add(demand)
    db.commit()
    db.refresh(demand)
    return HeatDemand.model_validate(demand, from_attributes=True)


@router.put("/heat-demands/{demand_id}", response_model=HeatDemand, tags=["Heat Demands"])
def update_heat_demand(demand_id: UUID, payload: HeatDemandUpdate, db: Session = Depends(get_db)) -> HeatDemand:
    demand = db.get(HeatDemandModel, demand_id)
    if not demand:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error_code": "HEAT_DEMAND_NOT_FOUND", "message": f"HeatDemand {demand_id} not found."},
        )
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(demand, key, value)
    if demand.max_temperature_c is not None and demand.max_temperature_c < demand.required_temperature_c:
        db.rollback()
        raise _validation_error("max_temperature_c cannot be lower than required_temperature_c")
    db.commit()
    db.refresh(demand)
    return HeatDemand.model_validate(demand, from_attributes=True)


@router.delete("/heat-demands/{demand_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["Heat Demands"])
def delete_heat_demand(demand_id: UUID, db: Session = Depends(get_db)) -> Response:
    demand = db.get(HeatDemandModel, demand_id)
    if not demand:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error_code": "HEAT_DEMAND_NOT_FOUND", "message": f"HeatDemand {demand_id} not found."},
        )
    db.delete(demand)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------------------
# Simulation
# ---------------------------------------------------------------------------


@router.post("/simulation/run", response_model=SimulationResult, tags=["Simulation"])
def run_simulation_endpoint(payload: SimulationRequest, db: Session = Depends(get_db)) -> SimulationResult:
    return run_simulation_service(db, payload)


@router.get("/simulation/{simulation_id}", response_model=SimulationResult, tags=["Simulation"])
def get_simulation(simulation_id: UUID, db: Session = Depends(get_db)) -> SimulationResult:
    return get_simulation_service(db, simulation_id)


@router.post("/simulation/compare", response_model=SimulationCompareResult, tags=["Simulation"])
def compare_simulations(payload: SimulationCompareRequest, db: Session = Depends(get_db)) -> SimulationCompareResult:
    return compare_simulations_service(db, payload)


# ---------------------------------------------------------------------------
# Thermal Storage
# ---------------------------------------------------------------------------


@router.get("/storage", response_model=StorageConfiguration, tags=["Thermal Storage"])
def get_storage(db: Session = Depends(get_db)) -> StorageConfiguration:
    storage = db.scalar(select(StorageConfigModel).limit(1))
    if not storage:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error_code": "STORAGE_NOT_FOUND", "message": "No storage configuration found."},
        )
    return StorageConfiguration.model_validate(storage, from_attributes=True)


@router.put("/storage/config", response_model=StorageConfiguration, tags=["Thermal Storage"])
def update_storage_config(payload: StorageConfigurationUpdate, db: Session = Depends(get_db)) -> StorageConfiguration:
    storage = db.scalar(select(StorageConfigModel).limit(1))
    if not storage:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error_code": "STORAGE_NOT_FOUND", "message": "No storage configuration found."},
        )
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(storage, key, value)
    if storage.initial_energy_kwh > storage.capacity_kwh:
        db.rollback()
        raise _validation_error("initial_energy_kwh cannot exceed capacity_kwh")
    if storage.min_soc_pct >= storage.max_soc_pct:
        db.rollback()
        raise _validation_error("max_soc_pct must be greater than min_soc_pct")
    db.commit()
    db.refresh(storage)
    return StorageConfiguration.model_validate(storage, from_attributes=True)


@router.post("/storage/simulate", response_model=StorageSimulateResult, tags=["Thermal Storage"])
def simulate_storage_endpoint(payload: StorageSimulateRequest, db: Session = Depends(get_db)) -> StorageSimulateResult:
    return simulate_storage_service(db, payload)


# ---------------------------------------------------------------------------
# ORC
# ---------------------------------------------------------------------------


@router.get("/orc/config", response_model=ORCConfiguration, tags=["ORC"])
def get_orc_config(db: Session = Depends(get_db)) -> ORCConfiguration:
    orc = db.scalar(select(ORCConfigModel).limit(1))
    if not orc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error_code": "ORC_NOT_FOUND", "message": "No ORC configuration found."},
        )
    return ORCConfiguration.model_validate(orc, from_attributes=True)


@router.put("/orc/config", response_model=ORCConfiguration, tags=["ORC"])
def update_orc_config(payload: ORCConfigurationUpdate, db: Session = Depends(get_db)) -> ORCConfiguration:
    orc = db.scalar(select(ORCConfigModel).limit(1))
    if not orc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error_code": "ORC_NOT_FOUND", "message": "No ORC configuration found."},
        )
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(orc, key, value)
    if orc.nominal_input_temp_c < orc.min_input_temp_c:
        db.rollback()
        raise _validation_error("nominal_input_temp_c cannot be lower than min_input_temp_c")
    if orc.max_thermal_input_kw < orc.min_thermal_input_kw:
        db.rollback()
        raise _validation_error("max_thermal_input_kw cannot be lower than min_thermal_input_kw")
    db.commit()
    db.refresh(orc)
    return ORCConfiguration.model_validate(orc, from_attributes=True)


@router.post("/orc/simulate", response_model=ORCSimulateResult, tags=["ORC"])
def simulate_orc_endpoint(payload: ORCSimulateRequest, db: Session = Depends(get_db)) -> ORCSimulateResult:
    return simulate_orc_service(db, payload)


# ---------------------------------------------------------------------------
# AI & Recommendations
# ---------------------------------------------------------------------------


@router.post("/ai/match-heat", response_model=AIMatchResult, tags=["AI & Recommendations"])
def match_heat(payload: AIMatchRequest, db: Session = Depends(get_db)) -> AIMatchResult:
    return match_heat_service(db, payload)


@router.post("/ai/optimize-allocation", response_model=AIOptimizeResult, tags=["AI & Recommendations"])
def optimize_allocation(payload: AIOptimizeRequest, db: Session = Depends(get_db)) -> AIOptimizeResult:
    return optimize_allocation_service(db, payload)


@router.post("/ai/forecast", response_model=ForecastResult, tags=["AI & Recommendations"])
def forecast_heat_demand(payload: AIForecastRequest, db: Session = Depends(get_db)) -> ForecastResult:
    return forecast_heat_demand_service(db, payload)


@router.get("/recommendations", response_model=list[Recommendation], tags=["AI & Recommendations"])
def list_recommendations(
    simulation_id: UUID | None = None,
    category: RecommendationCategory | None = None,
    db: Session = Depends(get_db),
) -> list[Recommendation]:
    return list_recommendations_service(db, simulation_id=simulation_id, category=category)
