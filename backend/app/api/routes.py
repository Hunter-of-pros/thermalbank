"""API v1 router scaffold (owned by Member 2).

All endpoints mirror shared/contracts/openapi.yaml under prefix /api/v1.
Member 2 implements persistence and delegates physics/AI to simulation-engine & ai-engine.
"""

from uuid import UUID

from fastapi import APIRouter, HTTPException, status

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

router = APIRouter()


def _not_implemented(endpoint: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        detail={"error_code": "NOT_IMPLEMENTED", "message": f"{endpoint} scaffold stub."},
    )


@router.get("/factories", response_model=list[Factory], tags=["Factories"])
def list_factories(factory_type: FactoryType | None = None, is_active: bool | None = None) -> list[Factory]:
    raise _not_implemented("GET /factories")


@router.get("/factories/{factory_id}", response_model=Factory, tags=["Factories"])
def get_factory(factory_id: UUID) -> Factory:
    raise _not_implemented("GET /factories/{factory_id}")


@router.post("/factories", response_model=Factory, status_code=status.HTTP_201_CREATED, tags=["Factories"])
def create_factory(payload: FactoryCreate) -> Factory:
    raise _not_implemented("POST /factories")


@router.put("/factories/{factory_id}", response_model=Factory, tags=["Factories"])
def update_factory(factory_id: UUID, payload: FactoryUpdate) -> Factory:
    raise _not_implemented("PUT /factories/{factory_id}")


@router.delete("/factories/{factory_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["Factories"])
def delete_factory(factory_id: UUID) -> None:
    raise _not_implemented("DELETE /factories/{factory_id}")


@router.get("/factories/{factory_id}/heat-sources", response_model=list[HeatSource], tags=["Heat Sources"])
def list_heat_sources(factory_id: UUID) -> list[HeatSource]:
    raise _not_implemented("GET /factories/{factory_id}/heat-sources")


@router.post("/factories/{factory_id}/heat-sources", response_model=HeatSource, status_code=status.HTTP_201_CREATED, tags=["Heat Sources"])
def create_heat_source(factory_id: UUID, payload: HeatSourceCreate) -> HeatSource:
    raise _not_implemented("POST /factories/{factory_id}/heat-sources")


@router.put("/heat-sources/{source_id}", response_model=HeatSource, tags=["Heat Sources"])
def update_heat_source(source_id: UUID, payload: HeatSourceUpdate) -> HeatSource:
    raise _not_implemented("PUT /heat-sources/{source_id}")


@router.delete("/heat-sources/{source_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["Heat Sources"])
def delete_heat_source(source_id: UUID) -> None:
    raise _not_implemented("DELETE /heat-sources/{source_id}")


@router.get("/factories/{factory_id}/heat-demands", response_model=list[HeatDemand], tags=["Heat Demands"])
def list_heat_demands(factory_id: UUID) -> list[HeatDemand]:
    raise _not_implemented("GET /factories/{factory_id}/heat-demands")


@router.post("/factories/{factory_id}/heat-demands", response_model=HeatDemand, status_code=status.HTTP_201_CREATED, tags=["Heat Demands"])
def create_heat_demand(factory_id: UUID, payload: HeatDemandCreate) -> HeatDemand:
    raise _not_implemented("POST /factories/{factory_id}/heat-demands")


@router.put("/heat-demands/{demand_id}", response_model=HeatDemand, tags=["Heat Demands"])
def update_heat_demand(demand_id: UUID, payload: HeatDemandUpdate) -> HeatDemand:
    raise _not_implemented("PUT /heat-demands/{demand_id}")


@router.delete("/heat-demands/{demand_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["Heat Demands"])
def delete_heat_demand(demand_id: UUID) -> None:
    raise _not_implemented("DELETE /heat-demands/{demand_id}")


@router.post("/simulation/run", response_model=SimulationResult, tags=["Simulation"])
def run_simulation_endpoint(payload: SimulationRequest) -> SimulationResult:
    raise _not_implemented("POST /simulation/run")


@router.get("/simulation/{simulation_id}", response_model=SimulationResult, tags=["Simulation"])
def get_simulation(simulation_id: UUID) -> SimulationResult:
    raise _not_implemented("GET /simulation/{simulation_id}")


@router.post("/simulation/compare", response_model=SimulationCompareResult, tags=["Simulation"])
def compare_simulations(payload: SimulationCompareRequest) -> SimulationCompareResult:
    raise _not_implemented("POST /simulation/compare")


@router.get("/storage", response_model=StorageConfiguration, tags=["Thermal Storage"])
def get_storage() -> StorageConfiguration:
    raise _not_implemented("GET /storage")


@router.put("/storage/config", response_model=StorageConfiguration, tags=["Thermal Storage"])
def update_storage_config(payload: StorageConfigurationUpdate) -> StorageConfiguration:
    raise _not_implemented("PUT /storage/config")


@router.post("/storage/simulate", response_model=StorageSimulateResult, tags=["Thermal Storage"])
def simulate_storage_endpoint(payload: StorageSimulateRequest) -> StorageSimulateResult:
    raise _not_implemented("POST /storage/simulate")


@router.get("/orc/config", response_model=ORCConfiguration, tags=["ORC"])
def get_orc_config() -> ORCConfiguration:
    raise _not_implemented("GET /orc/config")


@router.put("/orc/config", response_model=ORCConfiguration, tags=["ORC"])
def update_orc_config(payload: ORCConfigurationUpdate) -> ORCConfiguration:
    raise _not_implemented("PUT /orc/config")


@router.post("/orc/simulate", response_model=ORCSimulateResult, tags=["ORC"])
def simulate_orc_endpoint(payload: ORCSimulateRequest) -> ORCSimulateResult:
    raise _not_implemented("POST /orc/simulate")


@router.post("/ai/match-heat", response_model=AIMatchResult, tags=["AI & Recommendations"])
def match_heat(payload: AIMatchRequest) -> AIMatchResult:
    raise _not_implemented("POST /ai/match-heat")


@router.post("/ai/optimize-allocation", response_model=AIOptimizeResult, tags=["AI & Recommendations"])
def optimize_allocation(payload: AIOptimizeRequest) -> AIOptimizeResult:
    raise _not_implemented("POST /ai/optimize-allocation")


@router.post("/ai/forecast", response_model=ForecastResult, tags=["AI & Recommendations"])
def forecast_heat_demand(payload: AIForecastRequest) -> ForecastResult:
    raise _not_implemented("POST /ai/forecast")


@router.get("/recommendations", response_model=list[Recommendation], tags=["AI & Recommendations"])
def list_recommendations(
    simulation_id: UUID | None = None,
    category: RecommendationCategory | None = None,
) -> list[Recommendation]:
    raise _not_implemented("GET /recommendations")
