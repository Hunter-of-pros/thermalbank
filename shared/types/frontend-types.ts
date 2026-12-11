/**
 * AUTO-GENERATED FILE — DO NOT EDIT MANUALLY.
 * Source: shared/contracts/openapi.yaml
 * Regenerate: python3 shared/scripts/generate_frontend_types.py
 */

export type FactoryType = "cement" | "steel" | "textile" | "food_processing";

export type FactoryRole = "producer" | "consumer" | "prosumer";

export type HeatSourceType = "kiln_exhaust" | "furnace_offgas" | "slag_cooling" | "dryer_exhaust" | "boiler_flue" | "compressor_heat" | "other";

export type HeatProcessType = "dyeing" | "drying" | "steam_generation" | "pasteurization" | "sterilization" | "preheating" | "space_heating" | "other";

export type StorageMedium = "molten_salt" | "therminol_oil" | "pressurized_water" | "ceramic_brick" | "phase_change_material";

export type ORCWorkingFluid = "r245fa" | "r1233zd" | "pentane" | "toluene" | "cyclopentane";

export type OptimizationMode = "rule_based" | "cost_minimization" | "co2_minimization" | "exergy_maximization";

export type AllocationTargetType = "internal_reuse" | "factory_transfer" | "thermal_storage" | "orc_unit" | "rejected";

export type TransferStatus = "active" | "degraded" | "idle";

export type VisualizationFlowType = "internal_reuse" | "inter_factory_transfer" | "to_storage" | "from_storage" | "to_orc" | "rejected";

export type VisualizationFlowStatus = "active" | "congested" | "idle" | "loss_warning";

export type ORCOperatingStatus = "offline" | "standby" | "generating" | "overloaded";

export type RecommendationCategory = "heat_matching" | "storage_dispatch" | "orc_operation" | "maintenance" | "efficiency_upgrade";

export type RecommendationSeverity = "info" | "opportunity" | "warning" | "critical";

export interface Coordinates {
  x_m: number;
  y_m: number;
  z_m: number;
  latitude?: number | null;
  longitude?: number | null;
}

export interface OperatingSchedule {
  start_hour: number;
  end_hour: number;
  days_per_week: number;
  capacity_factor: number;
}

export interface Factory {
  id: string;
  name: string;
  factory_type: FactoryType;
  role: FactoryRole;
  description?: string | null;
  coordinates: Coordinates;
  operating_schedule: OperatingSchedule;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface FactoryCreate {
  name: string;
  factory_type: FactoryType;
  role: FactoryRole;
  description?: string | null;
  coordinates: Coordinates;
  operating_schedule: OperatingSchedule;
  is_active?: boolean;
}

export interface FactoryUpdate {
  name?: string;
  factory_type?: FactoryType;
  role?: FactoryRole;
  description?: string | null;
  coordinates?: Coordinates;
  operating_schedule?: OperatingSchedule;
  is_active?: boolean;
}

export interface HeatSource {
  id: string;
  factory_id: string;
  name: string;
  source_type: HeatSourceType;
  thermal_power_kw: number;
  recoverable_power_kw: number;
  temperature_c: number;
  min_recoverable_temp_c: number;
  availability_factor: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface HeatSourceCreate {
  name: string;
  source_type: HeatSourceType;
  thermal_power_kw: number;
  recoverable_power_kw: number;
  temperature_c: number;
  min_recoverable_temp_c: number;
  availability_factor?: number;
  is_active?: boolean;
}

export interface HeatSourceUpdate {
  name?: string;
  source_type?: HeatSourceType;
  thermal_power_kw?: number;
  recoverable_power_kw?: number;
  temperature_c?: number;
  min_recoverable_temp_c?: number;
  availability_factor?: number;
  is_active?: boolean;
}

export interface HeatDemand {
  id: string;
  factory_id: string;
  name: string;
  process_type: HeatProcessType;
  required_power_kw: number;
  required_temperature_c: number;
  max_temperature_c?: number | null;
  priority: number;
  flexible: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface HeatDemandCreate {
  name: string;
  process_type: HeatProcessType;
  required_power_kw: number;
  required_temperature_c: number;
  max_temperature_c?: number | null;
  priority?: number;
  flexible?: boolean;
  is_active?: boolean;
}

export interface HeatDemandUpdate {
  name?: string;
  process_type?: HeatProcessType;
  required_power_kw?: number;
  required_temperature_c?: number;
  max_temperature_c?: number | null;
  priority?: number;
  flexible?: boolean;
  is_active?: boolean;
}

export interface StorageConfiguration {
  id: string;
  name: string;
  medium: StorageMedium;
  capacity_kwh: number;
  initial_energy_kwh: number;
  min_soc_pct: number;
  max_soc_pct: number;
  max_charge_power_kw: number;
  max_discharge_power_kw: number;
  charge_efficiency_pct: number;
  discharge_efficiency_pct: number;
  hourly_loss_pct: number;
  operating_temp_c: number;
  coordinates: Coordinates;
  updated_at: string;
}

export interface StorageConfigurationUpdate {
  name?: string;
  medium?: StorageMedium;
  capacity_kwh?: number;
  initial_energy_kwh?: number;
  min_soc_pct?: number;
  max_soc_pct?: number;
  max_charge_power_kw?: number;
  max_discharge_power_kw?: number;
  charge_efficiency_pct?: number;
  discharge_efficiency_pct?: number;
  hourly_loss_pct?: number;
  operating_temp_c?: number;
  coordinates?: Coordinates;
}

export interface ORCConfiguration {
  id: string;
  name: string;
  working_fluid: ORCWorkingFluid;
  min_input_temp_c: number;
  nominal_input_temp_c: number;
  min_thermal_input_kw: number;
  max_thermal_input_kw: number;
  electrical_efficiency_pct: number;
  parasitic_load_pct: number;
  is_enabled: boolean;
  coordinates: Coordinates;
  updated_at: string;
}

export interface ORCConfigurationUpdate {
  name?: string;
  working_fluid?: ORCWorkingFluid;
  min_input_temp_c?: number;
  nominal_input_temp_c?: number;
  min_thermal_input_kw?: number;
  max_thermal_input_kw?: number;
  electrical_efficiency_pct?: number;
  parasitic_load_pct?: number;
  is_enabled?: boolean;
  coordinates?: Coordinates;
}

export interface SimulationSettings {
  duration_hours: number;
  timestep_hours: number;
  ambient_temp_c: number;
  internal_reuse_priority_pct: number;
  pipe_loss_per_100m_pct: number;
  min_temp_approach_c: number;
  electricity_price_usd_per_kwh: number;
  fuel_price_usd_per_kwh_thermal: number;
  co2_emission_factor_kg_per_kwh_thermal: number;
  co2_emission_factor_kg_per_kwh_electric: number;
  optimization_mode: OptimizationMode;
}

export interface HeatAllocation {
  id: string;
  source_id: string;
  source_factory_id: string;
  target_type: AllocationTargetType;
  target_id?: string | null;
  target_factory_id?: string | null;
  allocated_power_kw: number;
  allocated_energy_kwh: number;
  source_temp_c: number;
  delivered_temp_c: number;
  transfer_loss_kw: number;
  distance_m: number;
  priority_score: number;
}

export interface HeatTransfer {
  id: string;
  source_factory_id: string;
  destination_factory_id: string;
  source_id: string;
  demand_id: string;
  sent_power_kw: number;
  delivered_power_kw: number;
  pipe_loss_kw: number;
  sent_energy_kwh: number;
  delivered_energy_kwh: number;
  pipe_loss_kwh: number;
  distance_m: number;
  supply_temp_c: number;
  delivery_temp_c: number;
  status: TransferStatus;
}

export interface EnergyBalance {
  total_waste_heat_kwh: number;
  total_recoverable_heat_kwh: number;
  unrecoverable_heat_kwh: number;
  internal_reuse_kwh: number;
  transferred_heat_sent_kwh: number;
  transferred_heat_delivered_kwh: number;
  transfer_losses_kwh: number;
  storage_charged_kwh: number;
  storage_discharged_kwh: number;
  storage_losses_kwh: number;
  storage_net_delta_kwh: number;
  orc_thermal_input_kwh: number;
  electricity_generated_kwh: number;
  orc_rejected_heat_kwh: number;
  rejected_heat_kwh: number;
  conservation_residual_kwh: number;
  is_balanced: boolean;
  energy_savings_usd: number;
  co2_avoided_kg: number;
}

export interface SimulationRequest {
  scenario_name: string;
  factory_ids?: string[] | null;
  settings: SimulationSettings;
  storage_override?: StorageConfiguration | null;
  orc_override?: ORCConfiguration | null;
  ai_allocations?: HeatAllocation[] | null;
  include_visualization?: boolean;
}

export interface StorageSimulationSummary {
  storage_id: string;
  initial_energy_kwh: number;
  final_energy_kwh: number;
  fill_pct: number;
  total_charged_kwh: number;
  total_discharged_kwh: number;
  total_losses_kwh: number;
}

export interface ORCSimulationSummary {
  orc_id: string;
  operating_status: ORCOperatingStatus;
  thermal_input_kwh: number;
  net_electricity_kwh: number;
  rejected_heat_kwh: number;
  average_efficiency_pct: number;
}

export interface SimulationTimestep {
  hour_index: number;
  recoverable_heat_kwh: number;
  internal_reuse_kwh: number;
  transferred_heat_kwh: number;
  storage_soc_pct: number;
  electricity_generated_kwh: number;
  rejected_heat_kwh: number;
}

export interface Factory3DNode {
  factory_id: string;
  name: string;
  factory_type: FactoryType;
  coordinates: Coordinates;
  waste_heat_kw: number;
  demand_kw: number;
  status: TransferStatus;
}

export interface VisualizationFlow {
  flow_id: string;
  source_factory_id: string;
  destination_factory_id?: string | null;
  destination_entity_id?: string | null;
  heat_flow_power_kw: number;
  flow_type: VisualizationFlowType;
  flow_status: VisualizationFlowStatus;
  source_coordinates: Coordinates;
  destination_coordinates: Coordinates;
  temperature_c: number;
}

export interface VisualizationData {
  simulation_id: string;
  timestamp: string;
  storage_fill_pct: number;
  storage_energy_kwh: number;
  storage_coordinates: Coordinates;
  orc_operating_status: ORCOperatingStatus;
  orc_electrical_output_kw: number;
  orc_coordinates: Coordinates;
  factories: Factory3DNode[];
  flows: VisualizationFlow[];
}

export interface SimulationResult {
  simulation_id: string;
  scenario_name: string;
  status: "completed" | "failed";
  created_at: string;
  settings: SimulationSettings;
  energy_balance: EnergyBalance;
  allocations: HeatAllocation[];
  transfers: HeatTransfer[];
  storage_state: StorageSimulationSummary;
  orc_state: ORCSimulationSummary;
  timestep_series: SimulationTimestep[];
  visualization?: VisualizationData | null;
}

export interface SimulationCompareRequest {
  baseline_simulation_id: string;
  candidate_simulation_ids: string[];
}

export interface SimulationCompareDelta {
  simulation_id: string;
  scenario_name: string;
  recovered_heat_delta_kwh: number;
  electricity_delta_kwh: number;
  savings_delta_usd: number;
  co2_avoided_delta_kg: number;
}

export interface SimulationCompareResult {
  baseline: SimulationResult;
  comparisons: SimulationCompareDelta[];
}

export interface StorageSimulateRequest {
  timestep_hours: number;
  charge_power_profile_kw: number[];
  discharge_power_profile_kw: number[];
  storage_override?: StorageConfiguration | null;
}

export interface StorageSimulateResult {
  summary: StorageSimulationSummary;
  soc_series_pct: number[];
  energy_series_kwh: number[];
}

export interface ORCSimulateRequest {
  thermal_input_kw: number;
  source_temp_c: number;
  duration_hours: number;
  ambient_temp_c: number;
  orc_override?: ORCConfiguration | null;
}

export interface ORCSimulateResult {
  operating_status: ORCOperatingStatus;
  gross_electricity_kwh: number;
  parasitic_loss_kwh: number;
  net_electricity_kwh: number;
  rejected_heat_kwh: number;
  effective_efficiency_pct: number;
}

export interface AIMatchRequest {
  factory_ids?: string[] | null;
  min_temp_approach_c: number;
  max_distance_m: number;
  pipe_loss_per_100m_pct: number;
}

export interface HeatMatchCandidate {
  source_id: string;
  demand_id: string;
  source_factory_id: string;
  destination_factory_id: string;
  match_score: number;
  feasible_power_kw: number;
  distance_m: number;
  temp_margin_c: number;
  estimated_loss_pct: number;
}

export interface AIMatchResult {
  generated_at: string;
  matches: HeatMatchCandidate[];
}

export interface AIOptimizeRequest {
  simulation_settings: SimulationSettings;
  factory_ids?: string[] | null;
  objective: "maximize_savings" | "minimize_co2" | "maximize_heat_recovery";
}

export interface AIOptimizeResult {
  optimization_id: string;
  solver_status: "optimal" | "feasible" | "fallback_heuristic";
  objective_value: number;
  allocations: HeatAllocation[];
  recommendations: Recommendation[];
  generated_at: string;
}

export interface AIForecastRequest {
  factory_id: string;
  demand_id?: string | null;
  horizon_hours: number;
}

export interface ForecastPoint {
  timestamp: string;
  hour_offset: number;
  predicted_demand_kw: number;
  lower_bound_kw: number;
  upper_bound_kw: number;
  predicted_temp_c: number;
}

export interface ForecastResult {
  forecast_id: string;
  factory_id: string;
  demand_id?: string | null;
  horizon_hours: number;
  generated_at: string;
  model_name: string;
  points: ForecastPoint[];
  total_predicted_energy_kwh: number;
  confidence_level_pct: number;
}

export interface Recommendation {
  id: string;
  category: RecommendationCategory;
  severity: RecommendationSeverity;
  title: string;
  description: string;
  affected_factory_ids: string[];
  estimated_heat_recovery_kwh: number;
  estimated_cost_savings_usd: number;
  estimated_co2_reduction_kg: number;
  confidence_score: number;
  recommended_action: Record<string, unknown>;
  created_at: string;
}

export interface HealthResponse {
  status: "healthy" | "degraded";
  version: string;
  database: "connected" | "disconnected";
  simulation_engine: "ready" | "error";
  ai_engine: "ready" | "error";
  timestamp: string;
}

export interface ErrorResponse {
  error_code: string;
  message: string;
  details?: Record<string, unknown> | null;
}

/**
 * Props contract for Member 4's root 3D component consumed by Member 1's pages.
 * Defined in shared/contracts/visualization-contract.md.
 */
export interface DigitalTwinCanvasProps {
  visualization: VisualizationData | null;
  selectedFactoryId?: string | null;
  onSelectFactory?: (factoryId: string) => void;
  showRejectedHeat?: boolean;
  isLoading?: boolean;
}
