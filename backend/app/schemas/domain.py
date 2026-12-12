"""Pydantic v2 schemas matching shared/contracts/openapi.yaml 1:1."""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field, model_validator


class FactoryType(str, Enum):
    CEMENT = "cement"
    STEEL = "steel"
    TEXTILE = "textile"
    FOOD_PROCESSING = "food_processing"


class FactoryRole(str, Enum):
    PRODUCER = "producer"
    CONSUMER = "consumer"
    PROSUMER = "prosumer"


class HeatSourceType(str, Enum):
    KILN_EXHAUST = "kiln_exhaust"
    FURNACE_OFFGAS = "furnace_offgas"
    SLAG_COOLING = "slag_cooling"
    DRYER_EXHAUST = "dryer_exhaust"
    BOILER_FLUE = "boiler_flue"
    COMPRESSOR_HEAT = "compressor_heat"
    OTHER = "other"


class HeatProcessType(str, Enum):
    DYEING = "dyeing"
    DRYING = "drying"
    STEAM_GENERATION = "steam_generation"
    PASTEURIZATION = "pasteurization"
    STERILIZATION = "sterilization"
    PREHEATING = "preheating"
    SPACE_HEATING = "space_heating"
    OTHER = "other"


class StorageMedium(str, Enum):
    MOLTEN_SALT = "molten_salt"
    THERMINOL_OIL = "therminol_oil"
    PRESSURIZED_WATER = "pressurized_water"
    CERAMIC_BRICK = "ceramic_brick"
    PHASE_CHANGE_MATERIAL = "phase_change_material"


class ORCWorkingFluid(str, Enum):
    R245FA = "r245fa"
    R1233ZD = "r1233zd"
    PENTANE = "pentane"
    TOLUENE = "toluene"
    CYCLOPENTANE = "cyclopentane"


class OptimizationMode(str, Enum):
    RULE_BASED = "rule_based"
    COST_MINIMIZATION = "cost_minimization"
    CO2_MINIMIZATION = "co2_minimization"
    EXERGY_MAXIMIZATION = "exergy_maximization"


class AllocationTargetType(str, Enum):
    INTERNAL_REUSE = "internal_reuse"
    FACTORY_TRANSFER = "factory_transfer"
    THERMAL_STORAGE = "thermal_storage"
    ORC_UNIT = "orc_unit"
    REJECTED = "rejected"


class TransferStatus(str, Enum):
    ACTIVE = "active"
    DEGRADED = "degraded"
    IDLE = "idle"


class VisualizationFlowType(str, Enum):
    INTERNAL_REUSE = "internal_reuse"
    INTER_FACTORY_TRANSFER = "inter_factory_transfer"
    TO_STORAGE = "to_storage"
    FROM_STORAGE = "from_storage"
    TO_ORC = "to_orc"
    REJECTED = "rejected"


class VisualizationFlowStatus(str, Enum):
    ACTIVE = "active"
    CONGESTED = "congested"
    IDLE = "idle"
    LOSS_WARNING = "loss_warning"


class ORCOperatingStatus(str, Enum):
    OFFLINE = "offline"
    STANDBY = "standby"
    GENERATING = "generating"
    OVERLOADED = "overloaded"


class RecommendationCategory(str, Enum):
    HEAT_MATCHING = "heat_matching"
    STORAGE_DISPATCH = "storage_dispatch"
    ORC_OPERATION = "orc_operation"
    MAINTENANCE = "maintenance"
    EFFICIENCY_UPGRADE = "efficiency_upgrade"


class RecommendationSeverity(str, Enum):
    INFO = "info"
    OPPORTUNITY = "opportunity"
    WARNING = "warning"
    CRITICAL = "critical"


class Coordinates(BaseModel):
    x_m: float
    y_m: float
    z_m: float
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)


class OperatingSchedule(BaseModel):
    start_hour: int = Field(ge=0, le=23)
    end_hour: int = Field(ge=1, le=24)
    days_per_week: int = Field(ge=1, le=7)
    capacity_factor: float = Field(ge=0.0, le=1.0)

    @model_validator(mode="after")
    def validate_hours(self) -> "OperatingSchedule":
        if self.end_hour <= self.start_hour:
            raise ValueError("end_hour must be greater than start_hour")
        return self


class Factory(BaseModel):
    id: UUID
    name: str = Field(min_length=1, max_length=120)
    factory_type: FactoryType
    role: FactoryRole
    description: str | None = Field(default=None, max_length=500)
    coordinates: Coordinates
    operating_schedule: OperatingSchedule
    is_active: bool
    created_at: datetime
    updated_at: datetime


class FactoryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    factory_type: FactoryType
    role: FactoryRole
    description: str | None = Field(default=None, max_length=500)
    coordinates: Coordinates
    operating_schedule: OperatingSchedule
    is_active: bool = True


class FactoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    factory_type: FactoryType | None = None
    role: FactoryRole | None = None
    description: str | None = Field(default=None, max_length=500)
    coordinates: Coordinates | None = None
    operating_schedule: OperatingSchedule | None = None
    is_active: bool | None = None


class HeatSource(BaseModel):
    id: UUID
    factory_id: UUID
    name: str = Field(min_length=1, max_length=120)
    source_type: HeatSourceType
    thermal_power_kw: float = Field(gt=0)
    recoverable_power_kw: float = Field(ge=0)
    temperature_c: float = Field(gt=0, le=2000)
    min_recoverable_temp_c: float = Field(ge=0, le=1999)
    availability_factor: float = Field(ge=0.0, le=1.0)
    is_active: bool
    created_at: datetime
    updated_at: datetime

    @model_validator(mode="after")
    def validate_thermodynamics(self) -> "HeatSource":
        if self.recoverable_power_kw > self.thermal_power_kw:
            raise ValueError("recoverable_power_kw cannot exceed thermal_power_kw")
        if self.min_recoverable_temp_c >= self.temperature_c:
            raise ValueError("min_recoverable_temp_c must be < temperature_c")
        return self


class HeatSourceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    source_type: HeatSourceType
    thermal_power_kw: float = Field(gt=0)
    recoverable_power_kw: float = Field(ge=0)
    temperature_c: float = Field(gt=0, le=2000)
    min_recoverable_temp_c: float = Field(ge=0, le=1999)
    availability_factor: float = Field(default=0.95, ge=0.0, le=1.0)
    is_active: bool = True

    @model_validator(mode="after")
    def validate_thermodynamics(self) -> "HeatSourceCreate":
        if self.recoverable_power_kw > self.thermal_power_kw:
            raise ValueError("recoverable_power_kw cannot exceed thermal_power_kw")
        if self.min_recoverable_temp_c >= self.temperature_c:
            raise ValueError("min_recoverable_temp_c must be < temperature_c")
        return self


class HeatSourceUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    source_type: HeatSourceType | None = None
    thermal_power_kw: float | None = Field(default=None, gt=0)
    recoverable_power_kw: float | None = Field(default=None, ge=0)
    temperature_c: float | None = Field(default=None, gt=0, le=2000)
    min_recoverable_temp_c: float | None = Field(default=None, ge=0, le=1999)
    availability_factor: float | None = Field(default=None, ge=0.0, le=1.0)
    is_active: bool | None = None


class HeatDemand(BaseModel):
    id: UUID
    factory_id: UUID
    name: str = Field(min_length=1, max_length=120)
    process_type: HeatProcessType
    required_power_kw: float = Field(gt=0)
    required_temperature_c: float = Field(gt=0, le=1500)
    max_temperature_c: float | None = Field(default=None, gt=0, le=2000)
    priority: int = Field(ge=1, le=5)
    flexible: bool
    is_active: bool
    created_at: datetime
    updated_at: datetime


class HeatDemandCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    process_type: HeatProcessType
    required_power_kw: float = Field(gt=0)
    required_temperature_c: float = Field(gt=0, le=1500)
    max_temperature_c: float | None = Field(default=None, gt=0, le=2000)
    priority: int = Field(default=3, ge=1, le=5)
    flexible: bool = True
    is_active: bool = True

    @model_validator(mode="after")
    def validate_temperatures(self) -> "HeatDemandCreate":
        if self.max_temperature_c is not None and self.max_temperature_c < self.required_temperature_c:
            raise ValueError("max_temperature_c cannot be lower than required_temperature_c")
        return self


class HeatDemandUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    process_type: HeatProcessType | None = None
    required_power_kw: float | None = Field(default=None, gt=0)
    required_temperature_c: float | None = Field(default=None, gt=0, le=1500)
    max_temperature_c: float | None = Field(default=None, gt=0, le=2000)
    priority: int | None = Field(default=None, ge=1, le=5)
    flexible: bool | None = None
    is_active: bool | None = None


class StorageConfiguration(BaseModel):
    id: UUID
    name: str = Field(min_length=1, max_length=120)
    medium: StorageMedium
    capacity_kwh: float = Field(gt=0)
    initial_energy_kwh: float = Field(ge=0)
    min_soc_pct: float = Field(ge=0, le=100)
    max_soc_pct: float = Field(ge=0, le=100)
    max_charge_power_kw: float = Field(gt=0)
    max_discharge_power_kw: float = Field(gt=0)
    charge_efficiency_pct: float = Field(gt=0, le=100)
    discharge_efficiency_pct: float = Field(gt=0, le=100)
    hourly_loss_pct: float = Field(ge=0, le=20)
    operating_temp_c: float = Field(gt=0, le=1000)
    coordinates: Coordinates
    updated_at: datetime

    @model_validator(mode="after")
    def validate_bounds(self) -> "StorageConfiguration":
        if self.initial_energy_kwh > self.capacity_kwh:
            raise ValueError("initial_energy_kwh cannot exceed capacity_kwh")
        if self.min_soc_pct >= self.max_soc_pct:
            raise ValueError("max_soc_pct must be greater than min_soc_pct")
        return self


class StorageConfigurationUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    medium: StorageMedium | None = None
    capacity_kwh: float | None = Field(default=None, gt=0)
    initial_energy_kwh: float | None = Field(default=None, ge=0)
    min_soc_pct: float | None = Field(default=None, ge=0, le=100)
    max_soc_pct: float | None = Field(default=None, ge=0, le=100)
    max_charge_power_kw: float | None = Field(default=None, gt=0)
    max_discharge_power_kw: float | None = Field(default=None, gt=0)
    charge_efficiency_pct: float | None = Field(default=None, gt=0, le=100)
    discharge_efficiency_pct: float | None = Field(default=None, gt=0, le=100)
    hourly_loss_pct: float | None = Field(default=None, ge=0, le=20)
    operating_temp_c: float | None = Field(default=None, gt=0, le=1000)
    coordinates: Coordinates | None = None


class ORCConfiguration(BaseModel):
    id: UUID
    name: str = Field(min_length=1, max_length=120)
    working_fluid: ORCWorkingFluid
    min_input_temp_c: float = Field(gt=50, le=600)
    nominal_input_temp_c: float = Field(gt=60, le=800)
    min_thermal_input_kw: float = Field(gt=0)
    max_thermal_input_kw: float = Field(gt=0)
    electrical_efficiency_pct: float = Field(gt=0, le=45)
    parasitic_load_pct: float = Field(ge=0, le=30)
    is_enabled: bool
    coordinates: Coordinates
    updated_at: datetime

    @model_validator(mode="after")
    def validate_ranges(self) -> "ORCConfiguration":
        if self.nominal_input_temp_c < self.min_input_temp_c:
            raise ValueError("nominal_input_temp_c cannot be lower than min_input_temp_c")
        if self.max_thermal_input_kw < self.min_thermal_input_kw:
            raise ValueError("max_thermal_input_kw cannot be lower than min_thermal_input_kw")
        return self


class ORCConfigurationUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    working_fluid: ORCWorkingFluid | None = None
    min_input_temp_c: float | None = Field(default=None, gt=50, le=600)
    nominal_input_temp_c: float | None = Field(default=None, gt=60, le=800)
    min_thermal_input_kw: float | None = Field(default=None, gt=0)
    max_thermal_input_kw: float | None = Field(default=None, gt=0)
    electrical_efficiency_pct: float | None = Field(default=None, gt=0, le=45)
    parasitic_load_pct: float | None = Field(default=None, ge=0, le=30)
    is_enabled: bool | None = None
    coordinates: Coordinates | None = None


class SimulationSettings(BaseModel):
    duration_hours: float = Field(gt=0, le=8760)
    timestep_hours: float = Field(gt=0, le=24)
    ambient_temp_c: float = Field(ge=-50, le=60)
    internal_reuse_priority_pct: float = Field(ge=0, le=100)
    pipe_loss_per_100m_pct: float = Field(ge=0, le=25)
    min_temp_approach_c: float = Field(ge=1, le=100)
    electricity_price_usd_per_kwh: float = Field(ge=0)
    fuel_price_usd_per_kwh_thermal: float = Field(ge=0)
    co2_emission_factor_kg_per_kwh_thermal: float = Field(ge=0)
    co2_emission_factor_kg_per_kwh_electric: float = Field(ge=0)
    optimization_mode: OptimizationMode


class HeatAllocation(BaseModel):
    id: UUID
    source_id: UUID
    source_factory_id: UUID
    target_type: AllocationTargetType
    target_id: UUID | None = None
    target_factory_id: UUID | None = None
    allocated_power_kw: float = Field(ge=0)
    allocated_energy_kwh: float = Field(ge=0)
    source_temp_c: float
    delivered_temp_c: float
    transfer_loss_kw: float = Field(ge=0)
    distance_m: float = Field(ge=0)
    priority_score: float = Field(ge=0, le=1)


class HeatTransfer(BaseModel):
    id: UUID
    source_factory_id: UUID
    destination_factory_id: UUID
    source_id: UUID
    demand_id: UUID
    sent_power_kw: float = Field(ge=0)
    delivered_power_kw: float = Field(ge=0)
    pipe_loss_kw: float = Field(ge=0)
    sent_energy_kwh: float = Field(ge=0)
    delivered_energy_kwh: float = Field(ge=0)
    pipe_loss_kwh: float = Field(ge=0)
    distance_m: float = Field(ge=0)
    supply_temp_c: float
    delivery_temp_c: float
    status: TransferStatus


class EnergyBalance(BaseModel):
    total_waste_heat_kwh: float = Field(ge=0)
    total_recoverable_heat_kwh: float = Field(ge=0)
    unrecoverable_heat_kwh: float = Field(ge=0)
    internal_reuse_kwh: float = Field(ge=0)
    transferred_heat_sent_kwh: float = Field(ge=0)
    transferred_heat_delivered_kwh: float = Field(ge=0)
    transfer_losses_kwh: float = Field(ge=0)
    storage_charged_kwh: float = Field(ge=0)
    storage_discharged_kwh: float = Field(ge=0)
    storage_losses_kwh: float = Field(ge=0)
    storage_net_delta_kwh: float
    orc_thermal_input_kwh: float = Field(ge=0)
    electricity_generated_kwh: float = Field(ge=0)
    orc_rejected_heat_kwh: float = Field(ge=0)
    rejected_heat_kwh: float = Field(ge=0)
    conservation_residual_kwh: float
    is_balanced: bool
    energy_savings_usd: float = Field(ge=0)
    co2_avoided_kg: float = Field(ge=0)


class SimulationRequest(BaseModel):
    scenario_name: str = Field(min_length=1, max_length=120)
    factory_ids: list[UUID] | None = None
    settings: SimulationSettings
    storage_override: StorageConfiguration | None = None
    orc_override: ORCConfiguration | None = None
    ai_allocations: list[HeatAllocation] | None = None
    include_visualization: bool = True


class StorageSimulationSummary(BaseModel):
    storage_id: UUID
    initial_energy_kwh: float = Field(ge=0)
    final_energy_kwh: float = Field(ge=0)
    fill_pct: float = Field(ge=0, le=100)
    total_charged_kwh: float = Field(ge=0)
    total_discharged_kwh: float = Field(ge=0)
    total_losses_kwh: float = Field(ge=0)


class ORCSimulationSummary(BaseModel):
    orc_id: UUID
    operating_status: ORCOperatingStatus
    thermal_input_kwh: float = Field(ge=0)
    net_electricity_kwh: float = Field(ge=0)
    rejected_heat_kwh: float = Field(ge=0)
    average_efficiency_pct: float = Field(ge=0, le=45)


class SimulationTimestep(BaseModel):
    hour_index: int = Field(ge=0)
    recoverable_heat_kwh: float = Field(ge=0)
    internal_reuse_kwh: float = Field(ge=0)
    transferred_heat_kwh: float = Field(ge=0)
    storage_soc_pct: float = Field(ge=0, le=100)
    electricity_generated_kwh: float = Field(ge=0)
    rejected_heat_kwh: float = Field(ge=0)


class Factory3DNode(BaseModel):
    factory_id: UUID
    name: str
    factory_type: FactoryType
    coordinates: Coordinates
    waste_heat_kw: float = Field(ge=0)
    demand_kw: float = Field(ge=0)
    status: TransferStatus


class VisualizationFlow(BaseModel):
    flow_id: UUID
    source_factory_id: UUID
    destination_factory_id: UUID | None = None
    destination_entity_id: UUID | None = None
    heat_flow_power_kw: float = Field(ge=0)
    flow_type: VisualizationFlowType
    flow_status: VisualizationFlowStatus
    source_coordinates: Coordinates
    destination_coordinates: Coordinates
    temperature_c: float


class VisualizationData(BaseModel):
    simulation_id: UUID
    timestamp: datetime
    storage_fill_pct: float = Field(ge=0, le=100)
    storage_energy_kwh: float = Field(ge=0)
    storage_coordinates: Coordinates
    orc_operating_status: ORCOperatingStatus
    orc_electrical_output_kw: float = Field(ge=0)
    orc_coordinates: Coordinates
    factories: list[Factory3DNode]
    flows: list[VisualizationFlow]


class SimulationResult(BaseModel):
    simulation_id: UUID
    scenario_name: str
    status: str
    created_at: datetime
    settings: SimulationSettings
    energy_balance: EnergyBalance
    allocations: list[HeatAllocation]
    transfers: list[HeatTransfer]
    storage_state: StorageSimulationSummary
    orc_state: ORCSimulationSummary
    timestep_series: list[SimulationTimestep]
    visualization: VisualizationData | None = None


class SimulationCompareRequest(BaseModel):
    baseline_simulation_id: UUID
    candidate_simulation_ids: list[UUID] = Field(min_length=1, max_length=5)


class SimulationCompareDelta(BaseModel):
    simulation_id: UUID
    scenario_name: str
    recovered_heat_delta_kwh: float
    electricity_delta_kwh: float
    savings_delta_usd: float
    co2_avoided_delta_kg: float


class SimulationCompareResult(BaseModel):
    baseline: SimulationResult
    comparisons: list[SimulationCompareDelta]


class StorageSimulateRequest(BaseModel):
    timestep_hours: float = Field(gt=0, le=24)
    charge_power_profile_kw: list[float] = Field(min_length=1)
    discharge_power_profile_kw: list[float] = Field(min_length=1)
    storage_override: StorageConfiguration | None = None


class StorageSimulateResult(BaseModel):
    summary: StorageSimulationSummary
    soc_series_pct: list[float]
    energy_series_kwh: list[float]


class ORCSimulateRequest(BaseModel):
    thermal_input_kw: float = Field(ge=0)
    source_temp_c: float = Field(gt=0)
    duration_hours: float = Field(gt=0, le=8760)
    ambient_temp_c: float = Field(ge=-50, le=60)
    orc_override: ORCConfiguration | None = None


class ORCSimulateResult(BaseModel):
    operating_status: ORCOperatingStatus
    gross_electricity_kwh: float = Field(ge=0)
    parasitic_loss_kwh: float = Field(ge=0)
    net_electricity_kwh: float = Field(ge=0)
    rejected_heat_kwh: float = Field(ge=0)
    effective_efficiency_pct: float = Field(ge=0, le=45)


class AIMatchRequest(BaseModel):
    factory_ids: list[UUID] | None = None
    min_temp_approach_c: float = Field(ge=1, le=100)
    max_distance_m: float = Field(gt=0)
    pipe_loss_per_100m_pct: float = Field(ge=0, le=25)


class HeatMatchCandidate(BaseModel):
    source_id: UUID
    demand_id: UUID
    source_factory_id: UUID
    destination_factory_id: UUID
    match_score: float = Field(ge=0, le=1)
    feasible_power_kw: float = Field(ge=0)
    distance_m: float = Field(ge=0)
    temp_margin_c: float
    estimated_loss_pct: float = Field(ge=0, le=100)


class AIMatchResult(BaseModel):
    generated_at: datetime
    matches: list[HeatMatchCandidate]


class AIOptimizeRequest(BaseModel):
    simulation_settings: SimulationSettings
    factory_ids: list[UUID] | None = None
    objective: str


class AIOptimizeResult(BaseModel):
    optimization_id: UUID
    solver_status: str
    objective_value: float
    allocations: list[HeatAllocation]
    recommendations: list["Recommendation"]
    generated_at: datetime


class AIForecastRequest(BaseModel):
    factory_id: UUID
    demand_id: UUID | None = None
    horizon_hours: int = Field(ge=1, le=168)


class ForecastPoint(BaseModel):
    timestamp: datetime
    hour_offset: int = Field(ge=1)
    predicted_demand_kw: float = Field(ge=0)
    lower_bound_kw: float = Field(ge=0)
    upper_bound_kw: float = Field(ge=0)
    predicted_temp_c: float


class ForecastResult(BaseModel):
    forecast_id: UUID
    factory_id: UUID
    demand_id: UUID | None = None
    horizon_hours: int = Field(ge=1, le=168)
    generated_at: datetime
    model_name: str
    points: list[ForecastPoint]
    total_predicted_energy_kwh: float = Field(ge=0)
    confidence_level_pct: float = Field(ge=0, le=100)


class Recommendation(BaseModel):
    id: UUID
    category: RecommendationCategory
    severity: RecommendationSeverity
    title: str = Field(min_length=1, max_length=200)
    description: str
    affected_factory_ids: list[UUID]
    estimated_heat_recovery_kwh: float = Field(ge=0)
    estimated_cost_savings_usd: float = Field(ge=0)
    estimated_co2_reduction_kg: float = Field(ge=0)
    confidence_score: float = Field(ge=0, le=1)
    recommended_action: dict[str, Any]
    created_at: datetime


class HealthResponse(BaseModel):
    status: str
    version: str
    database: str
    simulation_engine: str
    ai_engine: str
    timestamp: datetime


class ErrorResponse(BaseModel):
    error_code: str
    message: str
    details: dict[str, Any] | None = None
