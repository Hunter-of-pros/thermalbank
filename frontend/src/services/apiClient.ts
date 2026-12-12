import { frontendConfig } from "../lib/env";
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

const COLD_START_HINT =
  "Unable to reach the ThermalBank backend right now (the serverless backend may still be initializing). Please wait a moment and click Retry.";

const RETRYABLE_HTTP_STATUSES = new Set([502, 503, 504]);
const REQUEST_TIMEOUT_MS = 45_000;

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly payload: ErrorResponse,
  ) {
    super(payload.message);
    this.name = "ApiClientError";
  }
}

function normalizeErrorPayload(status: number, statusText: string, raw: unknown): ErrorResponse {
  const fallbackMsg = statusText ? `HTTP ${status}: ${statusText}` : `HTTP ${status} error`;
  if (typeof raw !== "object" || raw === null) {
    if (RETRYABLE_HTTP_STATUSES.has(status)) {
      return { error_code: "BACKEND_WAKING", message: `HTTP ${status}: ${COLD_START_HINT}` };
    }
    return { error_code: "HTTP_ERROR", message: fallbackMsg };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.message === "string" && obj.message.trim() !== "") {
    const detailsObj =
      typeof obj.details === "object" && obj.details !== null
        ? (obj.details as Record<string, unknown>)
        : null;
    let displayMsg = `HTTP ${status}: ${obj.message}`;
    if (detailsObj && Array.isArray(detailsObj.errors) && detailsObj.errors.length > 0) {
      const firstErr = detailsObj.errors[0] as Record<string, unknown> | undefined;
      if (firstErr && typeof firstErr.msg === "string") {
        const loc = Array.isArray(firstErr.loc)
          ? firstErr.loc.filter((part) => part !== "body").join(".")
          : "";
        displayMsg = loc
          ? `HTTP ${status}: ${loc} — ${firstErr.msg}`
          : `HTTP ${status}: ${firstErr.msg}`;
      }
    }
    return {
      error_code: typeof obj.error_code === "string" ? obj.error_code : "HTTP_ERROR",
      message: displayMsg,
      details: detailsObj,
    };
  }
  if (typeof obj.detail === "string" && obj.detail.trim() !== "") {
    return { error_code: "HTTP_ERROR", message: `HTTP ${status}: ${obj.detail}` };
  }
  if (typeof obj.detail === "object" && obj.detail !== null && !Array.isArray(obj.detail)) {
    const detailObj = obj.detail as Record<string, unknown>;
    const msg =
      typeof detailObj.message === "string" && detailObj.message.trim() !== ""
        ? `HTTP ${status}: ${detailObj.message}`
        : fallbackMsg;
    return {
      error_code: typeof detailObj.error_code === "string" ? detailObj.error_code : "HTTP_ERROR",
      message: msg,
    };
  }
  if (Array.isArray(obj.detail) && obj.detail.length > 0) {
    const first = obj.detail[0] as Record<string, unknown> | undefined;
    if (first && typeof first.msg === "string") {
      return { error_code: "VALIDATION_ERROR", message: `HTTP ${status}: ${first.msg}` };
    }
  }
  return { error_code: "HTTP_ERROR", message: fallbackMsg };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithTimeout(url: string, init?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, {
      headers: { "Content-Type": "application/json", ...init?.headers },
      ...init,
      signal: init?.signal ?? controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  if (!frontendConfig.apiBaseUrl) {
    throw new ApiClientError(0, {
      error_code: "FRONTEND_CONFIG_ERROR",
      message:
        frontendConfig.configError ??
        "Missing VITE_API_BASE_URL configuration in production build.",
    });
  }

  const url = `${frontendConfig.apiBaseUrl}${path}`;
  const method = (init?.method ?? "GET").toUpperCase();
  const isTestMode =
    (import.meta as unknown as { env?: Record<string, string> }).env?.MODE === "test";
  const maxAttempts = method === "GET" && !isTestMode ? 3 : 1;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let response: Response;
    try {
      response = await fetchWithTimeout(url, init);
    } catch (err) {
      if (attempt < maxAttempts) {
        await delay(700 * attempt);
        continue;
      }
      const isTimeout = err instanceof DOMException && err.name === "AbortError";
      throw new ApiClientError(0, {
        error_code: isTimeout ? "BACKEND_TIMEOUT" : "BACKEND_UNAVAILABLE",
        message: COLD_START_HINT,
      });
    }

    if (!response.ok) {
      if (RETRYABLE_HTTP_STATUSES.has(response.status) && attempt < maxAttempts) {
        await delay(900 * attempt);
        continue;
      }
      const rawBody: unknown = await response.json().catch(() => null);
      const errorPayload = normalizeErrorPayload(response.status, response.statusText, rawBody);
      throw new ApiClientError(response.status, errorPayload);
    }

    if (response.status === 204) {
      return undefined as T;
    }
    return (await response.json()) as T;
  }

  throw new ApiClientError(0, {
    error_code: "BACKEND_UNAVAILABLE",
    message: COLD_START_HINT,
  });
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
