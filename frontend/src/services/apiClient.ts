import type {
  AIMatchRequest,
  AIMatchResult,
  AIOptimizeRequest,
  AIOptimizeResult,
  AIForecastRequest,
  ErrorResponse,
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
} from "../types";

const BASE_URL =
  (import.meta as unknown as { env?: Record<string, string> }).env
    ?.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly payload: ErrorResponse,
  ) {
    super(payload.message);
    this.name = "ApiClientError";
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json", ...init?.headers },
    ...init,
  });

  if (!response.ok) {
    const errorPayload: ErrorResponse = await response
      .json()
      .catch(() => ({ error_code: "HTTP_ERROR", message: response.statusText }));
    throw new ApiClientError(response.status, errorPayload);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

/**
 * Contract-aligned API client for Member 1.
 * Maps 1:1 to shared/contracts/openapi.yaml.
 */
export const thermalBankApi = {
  getHealth: () => requestJson<HealthResponse>("/health"),

  listFactories: () => requestJson<Factory[]>("/factories"),
  getFactory: (factoryId: string) => requestJson<Factory>(`/factories/${factoryId}`),
  createFactory: (body: FactoryCreate) =>
    requestJson<Factory>("/factories", { method: "POST", body: JSON.stringify(body) }),
  updateFactory: (factoryId: string, body: FactoryUpdate) =>
    requestJson<Factory>(`/factories/${factoryId}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteFactory: (factoryId: string) =>
    requestJson<void>(`/factories/${factoryId}`, { method: "DELETE" }),

  listHeatSources: (factoryId: string) =>
    requestJson<HeatSource[]>(`/factories/${factoryId}/heat-sources`),
  createHeatSource: (factoryId: string, body: HeatSourceCreate) =>
    requestJson<HeatSource>(`/factories/${factoryId}/heat-sources`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateHeatSource: (sourceId: string, body: HeatSourceUpdate) =>
    requestJson<HeatSource>(`/heat-sources/${sourceId}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteHeatSource: (sourceId: string) =>
    requestJson<void>(`/heat-sources/${sourceId}`, { method: "DELETE" }),

  listHeatDemands: (factoryId: string) =>
    requestJson<HeatDemand[]>(`/factories/${factoryId}/heat-demands`),
  createHeatDemand: (factoryId: string, body: HeatDemandCreate) =>
    requestJson<HeatDemand>(`/factories/${factoryId}/heat-demands`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateHeatDemand: (demandId: string, body: HeatDemandUpdate) =>
    requestJson<HeatDemand>(`/heat-demands/${demandId}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  deleteHeatDemand: (demandId: string) =>
    requestJson<void>(`/heat-demands/${demandId}`, { method: "DELETE" }),

  runSimulation: (body: SimulationRequest) =>
    requestJson<SimulationResult>("/simulation/run", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  getSimulation: (simulationId: string) =>
    requestJson<SimulationResult>(`/simulation/${simulationId}`),
  compareSimulations: (body: SimulationCompareRequest) =>
    requestJson<SimulationCompareResult>("/simulation/compare", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getStorage: () => requestJson<StorageConfiguration>("/storage"),
  updateStorageConfig: (body: StorageConfigurationUpdate) =>
    requestJson<StorageConfiguration>("/storage/config", {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  simulateStorage: (body: StorageSimulateRequest) =>
    requestJson<StorageSimulateResult>("/storage/simulate", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getORCConfig: () => requestJson<ORCConfiguration>("/orc/config"),
  updateORCConfig: (body: ORCConfigurationUpdate) =>
    requestJson<ORCConfiguration>("/orc/config", {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  simulateORC: (body: ORCSimulateRequest) =>
    requestJson<ORCSimulateResult>("/orc/simulate", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  matchHeat: (body: AIMatchRequest) =>
    requestJson<AIMatchResult>("/ai/match-heat", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  optimizeAllocation: (body: AIOptimizeRequest) =>
    requestJson<AIOptimizeResult>("/ai/optimize-allocation", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  forecastHeatDemand: (body: AIForecastRequest) =>
    requestJson<ForecastResult>("/ai/forecast", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  listRecommendations: (simulationId?: string) =>
    requestJson<Recommendation[]>(
      simulationId ? `/recommendations?simulation_id=${simulationId}` : "/recommendations",
    ),
};
