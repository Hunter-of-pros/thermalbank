import samplePark from "@shared/sample-data/industrial-park.json";
import type { thermalBankApi } from "@/services/apiClient";
import type {
  AIForecastRequest,
  AIMatchRequest,
  AIMatchResult,
  AIOptimizeRequest,
  AIOptimizeResult,
  Factory,
  FactoryCreate,
  FactoryUpdate,
  ForecastResult,
  HealthResponse,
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
  SimulationCompareRequest,
  SimulationCompareResult,
  SimulationRequest,
  SimulationResult,
  StorageConfiguration,
  StorageConfigurationUpdate,
  StorageSimulateRequest,
  StorageSimulateResult,
} from "@/types";

const factories = structuredClone(samplePark.factories) as Factory[];
const heatSources = structuredClone(samplePark.heat_sources) as HeatSource[];
const heatDemands = structuredClone(samplePark.heat_demands) as HeatDemand[];
let storageConfig = structuredClone(samplePark.storage_configuration) as StorageConfiguration;
let orcConfig = structuredClone(samplePark.orc_configuration) as ORCConfiguration;

const MOCK_SIMULATION_ID = "99999999-9999-4999-8999-999999999901";

const MOCK_SIMULATION: SimulationResult = {
  simulation_id: MOCK_SIMULATION_ID,
  scenario_name: `${samplePark.default_simulation_request.scenario_name} (Mock)`,
  status: "completed",
  created_at: "2026-12-11T08:05:00Z",
  settings: samplePark.default_simulation_request.settings as SimulationResult["settings"],
  energy_balance: {
    total_waste_heat_kwh: 350400,
    total_recoverable_heat_kwh: 243600,
    unrecoverable_heat_kwh: 106800,
    internal_reuse_kwh: 26400,
    transferred_heat_sent_kwh: 105600,
    transferred_heat_delivered_kwh: 102432,
    transfer_losses_kwh: 3168,
    storage_charged_kwh: 38400,
    storage_discharged_kwh: 34500,
    storage_losses_kwh: 1850,
    storage_net_delta_kwh: 2050,
    orc_thermal_input_kwh: 73200,
    electricity_generated_kwh: 12730,
    orc_rejected_heat_kwh: 60470,
    rejected_heat_kwh: 60470,
    conservation_residual_kwh: 0,
    is_balanced: true,
    energy_savings_usd: 7968,
    co2_avoided_kg: 34115,
  },
  allocations: [],
  transfers: [],
  storage_state: {
    storage_id: storageConfig.id,
    initial_energy_kwh: storageConfig.initial_energy_kwh,
    final_energy_kwh: 9550,
    fill_pct: 38.2,
    total_charged_kwh: 38400,
    total_discharged_kwh: 34500,
    total_losses_kwh: 1850,
  },
  orc_state: {
    orc_id: orcConfig.id,
    operating_status: "generating",
    thermal_input_kwh: 73200,
    net_electricity_kwh: 12730,
    rejected_heat_kwh: 60470,
    average_efficiency_pct: 17.4,
  },
  timestep_series: Array.from({ length: 24 }, (_, h) => ({
    hour_index: h,
    recoverable_heat_kwh: 10150,
    internal_reuse_kwh: 1100,
    transferred_heat_kwh: 4400,
    storage_soc_pct: Math.min(95, Math.max(15, 30 + Math.round(Math.sin((h / 24) * Math.PI) * 28))),
    electricity_generated_kwh: 530,
    rejected_heat_kwh: 2520,
  })),
  visualization: null,
};

const MOCK_RECOMMENDATIONS: Recommendation[] = [
  {
    id: "77777777-7777-4777-8777-777777777701",
    category: "heat_matching",
    severity: "opportunity",
    title: "Route Cement Kiln Exhaust to Textile Dyeing & Stenter",
    description:
      "Atlas Cement Works produces 3,150 kW recoverable heat at 340 °C, well above LoomCraft Textile Finishing's 130–160 °C demand.",
    affected_factory_ids: [
      "11111111-1111-4111-8111-111111111101",
      "11111111-1111-4111-8111-111111111103",
    ],
    estimated_heat_recovery_kwh: 2350,
    estimated_cost_savings_usd: 2820,
    estimated_co2_reduction_kg: 12400,
    confidence_score: 0.91,
    recommended_action: { source_id: "22222222-2222-4222-8222-222222222201" },
    created_at: "2026-12-11T08:05:00Z",
  },
  {
    id: "77777777-7777-4777-8777-777777777702",
    category: "storage_dispatch",
    severity: "info",
    title: "Buffer Off-Peak EAF Off-Gas in Central Therminol Bank",
    description:
      "Vulcan Electric Steel Mill's 460 °C off-gas can charge the central thermal bank during 06:00–22:00 to support overnight food-processing loads.",
    affected_factory_ids: [
      "11111111-1111-4111-8111-111111111102",
      "11111111-1111-4111-8111-111111111104",
    ],
    estimated_heat_recovery_kwh: 1650,
    estimated_cost_savings_usd: 1980,
    estimated_co2_reduction_kg: 8700,
    confidence_score: 0.86,
    recommended_action: { storage_id: "44444444-4444-4444-8444-444444444401" },
    created_at: "2026-12-11T08:05:00Z",
  },
];

const delay = <T,>(value: T, ms = 120): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(structuredClone(value)), ms));

const nowIso = () => new Date().toISOString();

export const mockApi: typeof thermalBankApi = {
  getHealth: () =>
    delay<HealthResponse>({
      status: "healthy",
      version: "0.1.0-mock",
      database: "connected",
      simulation_engine: "ready",
      ai_engine: "ready",
      timestamp: nowIso(),
    }),

  listFactories: () => delay(factories),
  getFactory: (factoryId) => {
    const found = factories.find((f) => f.id === factoryId);
    if (!found) return Promise.reject(new Error(`Factory ${factoryId} not found`));
    return delay(found);
  },
  createFactory: (body: FactoryCreate) => {
    const item: Factory = {
      id: crypto.randomUUID(),
      ...body,
      is_active: body.is_active ?? true,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    factories.push(item);
    return delay(item);
  },
  updateFactory: (factoryId, body: FactoryUpdate) => {
    const idx = factories.findIndex((f) => f.id === factoryId);
    if (idx === -1) return Promise.reject(new Error(`Factory ${factoryId} not found`));
    factories[idx] = { ...factories[idx], ...body, updated_at: nowIso() };
    return delay(factories[idx]);
  },
  deleteFactory: (factoryId) => {
    const idx = factories.findIndex((f) => f.id === factoryId);
    if (idx !== -1) factories.splice(idx, 1);
    return delay(undefined);
  },

  listHeatSources: (factoryId) => delay(heatSources.filter((s) => s.factory_id === factoryId)),
  createHeatSource: (factoryId, body: HeatSourceCreate) => {
    const item: HeatSource = {
      id: crypto.randomUUID(),
      factory_id: factoryId,
      ...body,
      availability_factor: body.availability_factor ?? 0.95,
      is_active: body.is_active ?? true,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    heatSources.push(item);
    return delay(item);
  },
  updateHeatSource: (sourceId, body: HeatSourceUpdate) => {
    const idx = heatSources.findIndex((s) => s.id === sourceId);
    if (idx === -1) return Promise.reject(new Error(`HeatSource ${sourceId} not found`));
    heatSources[idx] = { ...heatSources[idx], ...body, updated_at: nowIso() };
    return delay(heatSources[idx]);
  },
  deleteHeatSource: (sourceId) => {
    const idx = heatSources.findIndex((s) => s.id === sourceId);
    if (idx !== -1) heatSources.splice(idx, 1);
    return delay(undefined);
  },

  listHeatDemands: (factoryId) => delay(heatDemands.filter((d) => d.factory_id === factoryId)),
  createHeatDemand: (factoryId, body: HeatDemandCreate) => {
    const item: HeatDemand = {
      id: crypto.randomUUID(),
      factory_id: factoryId,
      ...body,
      priority: body.priority ?? 3,
      flexible: body.flexible ?? true,
      is_active: body.is_active ?? true,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    heatDemands.push(item);
    return delay(item);
  },
  updateHeatDemand: (demandId, body: HeatDemandUpdate) => {
    const idx = heatDemands.findIndex((d) => d.id === demandId);
    if (idx === -1) return Promise.reject(new Error(`HeatDemand ${demandId} not found`));
    heatDemands[idx] = { ...heatDemands[idx], ...body, updated_at: nowIso() };
    return delay(heatDemands[idx]);
  },
  deleteHeatDemand: (demandId) => {
    const idx = heatDemands.findIndex((d) => d.id === demandId);
    if (idx !== -1) heatDemands.splice(idx, 1);
    return delay(undefined);
  },

  runSimulation: (body: SimulationRequest) =>
    delay({ ...MOCK_SIMULATION, scenario_name: body.scenario_name, created_at: nowIso() }),
  getSimulation: () => delay(MOCK_SIMULATION),
  compareSimulations: (_body: SimulationCompareRequest) =>
    delay<SimulationCompareResult>({ baseline: MOCK_SIMULATION, comparisons: [] }),

  getStorage: () => delay(storageConfig),
  updateStorageConfig: (body: StorageConfigurationUpdate) => {
    storageConfig = { ...storageConfig, ...body, updated_at: nowIso() };
    return delay(storageConfig);
  },
  simulateStorage: (_body: StorageSimulateRequest) =>
    delay<StorageSimulateResult>({
      summary: MOCK_SIMULATION.storage_state,
      soc_series_pct: MOCK_SIMULATION.timestep_series.map((t) => t.storage_soc_pct),
      energy_series_kwh: MOCK_SIMULATION.timestep_series.map((t) => t.storage_soc_pct * 250),
    }),

  getORCConfig: () => delay(orcConfig),
  updateORCConfig: (body: ORCConfigurationUpdate) => {
    orcConfig = { ...orcConfig, ...body, updated_at: nowIso() };
    return delay(orcConfig);
  },
  simulateORC: (_body: ORCSimulateRequest) =>
    delay<ORCSimulateResult>({
      operating_status: "generating",
      gross_electricity_kwh: 13540,
      parasitic_loss_kwh: 810,
      net_electricity_kwh: 12730,
      rejected_heat_kwh: 60470,
      effective_efficiency_pct: 17.4,
    }),

  matchHeat: (_body: AIMatchRequest) =>
    delay<AIMatchResult>({ generated_at: nowIso(), matches: [] }),
  optimizeAllocation: (_body: AIOptimizeRequest) =>
    delay<AIOptimizeResult>({
      optimization_id: crypto.randomUUID(),
      solver_status: "feasible",
      objective_value: 7968,
      allocations: [],
      recommendations: MOCK_RECOMMENDATIONS,
      generated_at: nowIso(),
    }),
  forecastHeatDemand: (body: AIForecastRequest) =>
    delay<ForecastResult>({
      forecast_id: crypto.randomUUID(),
      factory_id: body.factory_id,
      demand_id: body.demand_id ?? null,
      horizon_hours: body.horizon_hours,
      generated_at: nowIso(),
      model_name: "mock-baseline",
      points: [],
      total_predicted_energy_kwh: 0,
      confidence_level_pct: 90,
    }),
  listRecommendations: () => delay(MOCK_RECOMMENDATIONS),
};
