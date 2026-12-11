"""Internal Python interface contracts for the AI/ML & Optimization module.

All field names and units strictly follow shared/contracts/ai-contract.md
and shared/contracts/openapi.yaml.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Literal
from uuid import UUID

OptimizationObjective = Literal["maximize_savings", "minimize_co2", "maximize_heat_recovery"]


@dataclass(frozen=True)
class CoordinatesData:
    x_m: float
    y_m: float
    z_m: float
    latitude: float | None = None
    longitude: float | None = None


@dataclass(frozen=True)
class FactoryData:
    id: UUID
    name: str
    factory_type: str
    role: str
    coordinates: CoordinatesData
    capacity_factor: float = 1.0
    is_active: bool = True


@dataclass(frozen=True)
class HeatSourceData:
    id: UUID
    factory_id: UUID
    name: str
    source_type: str
    thermal_power_kw: float
    recoverable_power_kw: float
    temperature_c: float
    min_recoverable_temp_c: float
    availability_factor: float = 1.0
    is_active: bool = True


@dataclass(frozen=True)
class HeatDemandData:
    id: UUID
    factory_id: UUID
    name: str
    process_type: str
    required_power_kw: float
    required_temperature_c: float
    max_temperature_c: float | None = None
    priority: int = 3
    flexible: bool = True
    is_active: bool = True


@dataclass(frozen=True)
class HeatMatchCandidateData:
    source_id: UUID
    demand_id: UUID
    source_factory_id: UUID
    destination_factory_id: UUID
    match_score: float
    feasible_power_kw: float
    distance_m: float
    temp_margin_c: float
    estimated_loss_pct: float


@dataclass(frozen=True)
class AIMatchResultData:
    generated_at: datetime
    matches: list[HeatMatchCandidateData]


@dataclass(frozen=True)
class HeatAllocationProposal:
    id: UUID
    source_id: UUID
    source_factory_id: UUID
    target_type: str
    target_id: UUID | None
    target_factory_id: UUID | None
    allocated_power_kw: float
    allocated_energy_kwh: float
    source_temp_c: float
    delivered_temp_c: float
    transfer_loss_kw: float
    distance_m: float
    priority_score: float


@dataclass(frozen=True)
class RecommendationData:
    id: UUID
    category: str
    severity: str
    title: str
    description: str
    affected_factory_ids: list[UUID]
    estimated_heat_recovery_kwh: float
    estimated_cost_savings_usd: float
    estimated_co2_reduction_kg: float
    confidence_score: float
    recommended_action: dict[str, Any]
    created_at: datetime


@dataclass(frozen=True)
class AIOptimizeResultData:
    optimization_id: UUID
    solver_status: Literal["optimal", "feasible", "fallback_heuristic"]
    objective_value: float
    allocations: list[HeatAllocationProposal]
    recommendations: list[RecommendationData]
    generated_at: datetime


@dataclass(frozen=True)
class ForecastPointData:
    timestamp: datetime
    hour_offset: int
    predicted_demand_kw: float
    lower_bound_kw: float
    upper_bound_kw: float
    predicted_temp_c: float


@dataclass(frozen=True)
class ForecastResultData:
    forecast_id: UUID
    factory_id: UUID
    demand_id: UUID | None
    horizon_hours: int
    generated_at: datetime
    model_name: str
    points: list[ForecastPointData] = field(default_factory=list)
    total_predicted_energy_kwh: float = 0.0
    confidence_level_pct: float = 95.0
