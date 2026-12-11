"""Typed data contracts for thermalbank_engine (Member 4).

Field names and units map 1:1 to shared/contracts/openapi.yaml
and shared/contracts/simulation-contract.md.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import Literal
from uuid import UUID


@dataclass(frozen=True)
class CoordinatesData:
    x_m: float
    y_m: float
    z_m: float
    latitude: float | None = None
    longitude: float | None = None


@dataclass(frozen=True)
class OperatingScheduleData:
    start_hour: int
    end_hour: int
    days_per_week: int
    capacity_factor: float


@dataclass(frozen=True)
class FactoryData:
    id: UUID
    name: str
    factory_type: str
    role: str
    coordinates: CoordinatesData
    operating_schedule: OperatingScheduleData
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
class StorageConfigurationData:
    id: UUID
    name: str
    medium: str
    capacity_kwh: float
    initial_energy_kwh: float
    min_soc_pct: float
    max_soc_pct: float
    max_charge_power_kw: float
    max_discharge_power_kw: float
    charge_efficiency_pct: float
    discharge_efficiency_pct: float
    hourly_loss_pct: float
    operating_temp_c: float
    coordinates: CoordinatesData


@dataclass(frozen=True)
class ORCConfigurationData:
    id: UUID
    name: str
    working_fluid: str
    min_input_temp_c: float
    nominal_input_temp_c: float
    min_thermal_input_kw: float
    max_thermal_input_kw: float
    electrical_efficiency_pct: float
    parasitic_load_pct: float
    is_enabled: bool
    coordinates: CoordinatesData


@dataclass(frozen=True)
class SimulationSettingsData:
    duration_hours: float
    timestep_hours: float
    ambient_temp_c: float
    internal_reuse_priority_pct: float
    pipe_loss_per_100m_pct: float
    min_temp_approach_c: float
    electricity_price_usd_per_kwh: float
    fuel_price_usd_per_kwh_thermal: float
    co2_emission_factor_kg_per_kwh_thermal: float
    co2_emission_factor_kg_per_kwh_electric: float
    optimization_mode: str = "rule_based"


@dataclass(frozen=True)
class HeatAllocationData:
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
class HeatTransferData:
    id: UUID
    source_factory_id: UUID
    destination_factory_id: UUID
    source_id: UUID
    demand_id: UUID
    sent_power_kw: float
    delivered_power_kw: float
    pipe_loss_kw: float
    sent_energy_kwh: float
    delivered_energy_kwh: float
    pipe_loss_kwh: float
    distance_m: float
    supply_temp_c: float
    delivery_temp_c: float
    status: Literal["active", "degraded", "idle"]


@dataclass(frozen=True)
class EnergyBalanceData:
    total_waste_heat_kwh: float
    total_recoverable_heat_kwh: float
    unrecoverable_heat_kwh: float
    internal_reuse_kwh: float
    transferred_heat_sent_kwh: float
    transferred_heat_delivered_kwh: float
    transfer_losses_kwh: float
    storage_charged_kwh: float
    storage_discharged_kwh: float
    storage_losses_kwh: float
    storage_net_delta_kwh: float
    orc_thermal_input_kwh: float
    electricity_generated_kwh: float
    orc_rejected_heat_kwh: float
    rejected_heat_kwh: float
    conservation_residual_kwh: float
    is_balanced: bool
    energy_savings_usd: float
    co2_avoided_kg: float


@dataclass(frozen=True)
class StorageSimulationSummaryData:
    storage_id: UUID
    initial_energy_kwh: float
    final_energy_kwh: float
    fill_pct: float
    total_charged_kwh: float
    total_discharged_kwh: float
    total_losses_kwh: float


@dataclass(frozen=True)
class ORCSimulationSummaryData:
    orc_id: UUID
    operating_status: Literal["offline", "standby", "generating", "overloaded"]
    thermal_input_kwh: float
    net_electricity_kwh: float
    rejected_heat_kwh: float
    average_efficiency_pct: float


@dataclass(frozen=True)
class SimulationTimestepData:
    hour_index: int
    recoverable_heat_kwh: float
    internal_reuse_kwh: float
    transferred_heat_kwh: float
    storage_soc_pct: float
    electricity_generated_kwh: float
    rejected_heat_kwh: float


@dataclass(frozen=True)
class Factory3DNodeData:
    factory_id: UUID
    name: str
    factory_type: str
    coordinates: CoordinatesData
    waste_heat_kw: float
    demand_kw: float
    status: Literal["active", "degraded", "idle"]


@dataclass(frozen=True)
class VisualizationFlowData:
    flow_id: UUID
    source_factory_id: UUID
    destination_factory_id: UUID | None
    destination_entity_id: UUID | None
    heat_flow_power_kw: float
    flow_type: str
    flow_status: str
    source_coordinates: CoordinatesData
    destination_coordinates: CoordinatesData
    temperature_c: float


@dataclass(frozen=True)
class VisualizationDataModel:
    simulation_id: UUID
    timestamp: datetime
    storage_fill_pct: float
    storage_energy_kwh: float
    storage_coordinates: CoordinatesData
    orc_operating_status: Literal["offline", "standby", "generating", "overloaded"]
    orc_electrical_output_kw: float
    orc_coordinates: CoordinatesData
    factories: list[Factory3DNodeData]
    flows: list[VisualizationFlowData]


@dataclass(frozen=True)
class SimulationEngineInput:
    simulation_id: UUID
    scenario_name: str
    factories: list[FactoryData]
    heat_sources: list[HeatSourceData]
    heat_demands: list[HeatDemandData]
    storage_config: StorageConfigurationData
    orc_config: ORCConfigurationData
    settings: SimulationSettingsData
    ai_allocations: list[HeatAllocationData] | None = None
    include_visualization: bool = True


@dataclass(frozen=True)
class SimulationResultData:
    simulation_id: UUID
    scenario_name: str
    status: Literal["completed", "failed"]
    created_at: datetime
    settings: SimulationSettingsData
    energy_balance: EnergyBalanceData
    allocations: list[HeatAllocationData]
    transfers: list[HeatTransferData]
    storage_state: StorageSimulationSummaryData
    orc_state: ORCSimulationSummaryData
    timestep_series: list[SimulationTimestepData] = field(default_factory=list)
    visualization: VisualizationDataModel | None = None
