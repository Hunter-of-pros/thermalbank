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
  VisualizationData,
  VisualizationFlow,
} from "@/types";

const factories = structuredClone(samplePark.factories) as Factory[];
const heatSources = structuredClone(samplePark.heat_sources) as HeatSource[];
const heatDemands = structuredClone(samplePark.heat_demands) as HeatDemand[];
let storageConfig = structuredClone(samplePark.storage_configuration) as StorageConfiguration;
let orcConfig = structuredClone(samplePark.orc_configuration) as ORCConfiguration;

const MOCK_SIMULATION_ID = "99999999-9999-4999-8999-999999999901";

const MOCK_SIMULATION: SimulationResult = {
  simulation_id: MOCK_SIMULATION_ID,
  scenario_name: `${samplePark.default_simulation_request.scenario_name} (Simulated data — not measured)`,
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

function buildMockVisualization(simulationId: string, timestamp: string): VisualizationData {
  const activeFactories = factories.filter((f) => f.is_active);
  const facMap = new Map(activeFactories.map((f) => [f.id, f]));

  const nodes = activeFactories.map((f) => {
    const wasteKw = heatSources
      .filter((s) => s.factory_id === f.id && s.is_active)
      .reduce((sum, s) => sum + s.recoverable_power_kw, 0);
    const demandKw = heatDemands
      .filter((d) => d.factory_id === f.id && d.is_active)
      .reduce((sum, d) => sum + d.required_power_kw, 0);
    return {
      factory_id: f.id,
      name: f.name,
      factory_type: f.factory_type,
      coordinates: f.coordinates,
      waste_heat_kw: wasteKw,
      demand_kw: demandKw,
      status: "active" as const,
    };
  });

  const cement = facMap.get("11111111-1111-4111-8111-111111111101");
  const steel = facMap.get("11111111-1111-4111-8111-111111111102");
  const textile = facMap.get("11111111-1111-4111-8111-111111111103");
  const food = facMap.get("11111111-1111-4111-8111-111111111104");
  const coolingBayCoords = { x_m: 65, y_m: 0, z_m: -48 };

  const flows: VisualizationFlow[] = [];

  if (cement && textile) {
    flows.push({
      flow_id: "66666666-6666-4666-8666-666666666601",
      source_factory_id: cement.id,
      destination_factory_id: textile.id,
      destination_entity_id: "33333333-3333-4333-8333-333333333302",
      heat_flow_power_kw: 2350,
      flow_type: "inter_factory_transfer",
      flow_status: "active",
      source_coordinates: cement.coordinates,
      destination_coordinates: textile.coordinates,
      temperature_c: 340,
    });
  }
  if (steel) {
    flows.push({
      flow_id: "66666666-6666-4666-8666-666666666602",
      source_factory_id: steel.id,
      destination_factory_id: steel.id,
      destination_entity_id: "33333333-3333-4333-8333-333333333301",
      heat_flow_power_kw: 1100,
      flow_type: "internal_reuse",
      flow_status: "active",
      source_coordinates: steel.coordinates,
      destination_coordinates: {
        x_m: steel.coordinates.x_m - 26,
        y_m: 0,
        z_m: steel.coordinates.z_m + 18,
      },
      temperature_c: 460,
    });
  }
  if (steel && food) {
    flows.push({
      flow_id: "66666666-6666-4666-8666-666666666603",
      source_factory_id: steel.id,
      destination_factory_id: food.id,
      destination_entity_id: "33333333-3333-4333-8333-333333333305",
      heat_flow_power_kw: 2050,
      flow_type: "inter_factory_transfer",
      flow_status: "active",
      source_coordinates: steel.coordinates,
      destination_coordinates: food.coordinates,
      temperature_c: 290,
    });
  }
  if (cement) {
    flows.push({
      flow_id: "66666666-6666-4666-8666-666666666604",
      source_factory_id: cement.id,
      destination_factory_id: null,
      destination_entity_id: storageConfig.id,
      heat_flow_power_kw: 1600,
      flow_type: "to_storage",
      flow_status: "active",
      source_coordinates: cement.coordinates,
      destination_coordinates: storageConfig.coordinates,
      temperature_c: 265,
    });
  }
  if (food) {
    flows.push({
      flow_id: "66666666-6666-4666-8666-666666666605",
      source_factory_id: cement?.id ?? food.id,
      destination_factory_id: food.id,
      destination_entity_id: "33333333-3333-4333-8333-333333333304",
      heat_flow_power_kw: 850,
      flow_type: "from_storage",
      flow_status: "active",
      source_coordinates: storageConfig.coordinates,
      destination_coordinates: food.coordinates,
      temperature_c: 245,
    });
  }
  if (steel) {
    flows.push({
      flow_id: "66666666-6666-4666-8666-666666666606",
      source_factory_id: steel.id,
      destination_factory_id: null,
      destination_entity_id: orcConfig.id,
      heat_flow_power_kw: 3050,
      flow_type: "to_orc",
      flow_status: "active",
      source_coordinates: steel.coordinates,
      destination_coordinates: orcConfig.coordinates,
      temperature_c: 380,
    });
    flows.push({
      flow_id: "66666666-6666-4666-8666-666666666607",
      source_factory_id: steel.id,
      destination_factory_id: null,
      destination_entity_id: null,
      heat_flow_power_kw: 2520,
      flow_type: "rejected",
      flow_status: "loss_warning",
      source_coordinates: orcConfig.coordinates,
      destination_coordinates: coolingBayCoords,
      temperature_c: 88,
    });
  }

  return {
    simulation_id: simulationId,
    timestamp,
    storage_fill_pct: 38.2,
    storage_energy_kwh: 9550,
    storage_coordinates: storageConfig.coordinates,
    orc_operating_status: orcConfig.is_enabled ? "generating" : "offline",
    orc_electrical_output_kw: orcConfig.is_enabled ? 530.4 : 0,
    orc_coordinates: orcConfig.coordinates,
    factories: nodes,
    flows,
  };
}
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

  runSimulation: (body: SimulationRequest) => {
    const ts = nowIso();
    return delay({
      ...MOCK_SIMULATION,
      scenario_name: body.scenario_name,
      created_at: ts,
      visualization:
        body.include_visualization === false
          ? null
          : buildMockVisualization(MOCK_SIMULATION_ID, ts),
    });
  },
  getSimulation: () =>
    delay({
      ...MOCK_SIMULATION,
      visualization: buildMockVisualization(
        MOCK_SIMULATION_ID,
        MOCK_SIMULATION.created_at,
      ),
    }),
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
    delay<AIMatchResult>({
      generated_at: nowIso(),
      matches: [
        {
          source_id: "22222222-2222-4222-8222-222222222201",
          demand_id: "33333333-3333-4333-8333-333333333302",
          source_factory_id: "11111111-1111-4111-8111-111111111101",
          destination_factory_id: "11111111-1111-4111-8111-111111111103",
          match_score: 0.94,
          feasible_power_kw: 1400,
          distance_m: 158,
          temp_margin_c: 210,
          estimated_loss_pct: 2.37,
        },
        {
          source_id: "22222222-2222-4222-8222-222222222203",
          demand_id: "33333333-3333-4333-8333-333333333301",
          source_factory_id: "11111111-1111-4111-8111-111111111102",
          destination_factory_id: "11111111-1111-4111-8111-111111111102",
          match_score: 0.98,
          feasible_power_kw: 1100,
          distance_m: 0,
          temp_margin_c: 250,
          estimated_loss_pct: 0,
        },
      ],
    }),
  optimizeAllocation: (_body: AIOptimizeRequest) =>
    delay<AIOptimizeResult>({
      optimization_id: crypto.randomUUID(),
      solver_status: "optimal",
      objective_value: 7968,
      allocations: [
        {
          id: "88888888-8888-4888-8888-888888888801",
          source_id: "22222222-2222-4222-8222-222222222203",
          source_factory_id: "11111111-1111-4111-8111-111111111102",
          target_type: "internal_reuse",
          target_id: "33333333-3333-4333-8333-333333333301",
          target_factory_id: "11111111-1111-4111-8111-111111111102",
          allocated_power_kw: 1100,
          allocated_energy_kwh: 26400,
          source_temp_c: 460,
          delivered_temp_c: 455,
          transfer_loss_kw: 0,
          distance_m: 0,
          priority_score: 0.98,
        },
        {
          id: "88888888-8888-4888-8888-888888888802",
          source_id: "22222222-2222-4222-8222-222222222201",
          source_factory_id: "11111111-1111-4111-8111-111111111101",
          target_type: "factory_transfer",
          target_id: "33333333-3333-4333-8333-333333333302",
          target_factory_id: "11111111-1111-4111-8111-111111111103",
          allocated_power_kw: 1400,
          allocated_energy_kwh: 33600,
          source_temp_c: 340,
          delivered_temp_c: 325,
          transfer_loss_kw: 33.2,
          distance_m: 158,
          priority_score: 0.94,
        },
      ],
      recommendations: MOCK_RECOMMENDATIONS,
      generated_at: nowIso(),
    }),
  forecastHeatDemand: (body: AIForecastRequest) => {
    const factory = factories.find((f) => f.id === body.factory_id);
    if (!factory) {
      return Promise.reject(new Error(`Factory ${body.factory_id} not found`));
    }
    const matchingDemands = heatDemands.filter(
      (d) =>
        d.factory_id === body.factory_id &&
        d.is_active &&
        (body.demand_id == null || d.id === body.demand_id),
    );
    const baseKw = matchingDemands.reduce((sum, d) => sum + d.required_power_kw, 0);
    const weightedTempC =
      baseKw > 0
        ? matchingDemands.reduce(
            (sum, d) => sum + d.required_temperature_c * d.required_power_kw,
            0,
          ) / baseKw
        : 0;

    const startMs = Date.UTC(2026, 11, 12, 0, 0, 0);
    const { start_hour, end_hour, capacity_factor } = factory.operating_schedule;

    const points = Array.from({ length: body.horizon_hours }, (_, idx) => {
      const hourOffset = idx + 1;
      const tsDate = new Date(startMs + hourOffset * 3_600_000);
      const hourOfDay = tsDate.getUTCHours();
      const inWindow = hourOfDay >= start_hour && hourOfDay < end_hour;
      const loadFactor = inWindow ? capacity_factor : 0.25;
      const predicted = Number((baseKw * loadFactor).toFixed(1));
      const lower = Math.max(0, Number((predicted * 0.88).toFixed(1)));
      const upper = Math.max(predicted, Number((predicted * 1.12).toFixed(1)));

      return {
        timestamp: tsDate.toISOString(),
        hour_offset: hourOffset,
        predicted_demand_kw: predicted,
        lower_bound_kw: lower,
        upper_bound_kw: upper,
        predicted_temp_c: Number(weightedTempC.toFixed(1)),
      };
    });

    const totalEnergyKwh = Number(
      points.reduce((sum, pt) => sum + pt.predicted_demand_kw, 0).toFixed(1),
    );

    return delay<ForecastResult>({
      forecast_id: crypto.randomUUID(),
      factory_id: body.factory_id,
      demand_id: body.demand_id ?? null,
      horizon_hours: body.horizon_hours,
      generated_at: nowIso(),
      model_name: "Mock schedule baseline (simulated)",
      points,
      total_predicted_energy_kwh: totalEnergyKwh,
      confidence_level_pct: 90,
    });
  },
  listRecommendations: () => delay(MOCK_RECOMMENDATIONS),
};
