/**
 * Centralized API service layer for ThermalBank Frontend.
 *
 * Wraps `thermalBankApi` from `../apiClient` with timeout handling,
 * network-failure normalization, and explicit SIMULATION_UNAVAILABLE detection.
 * Does not duplicate or invent contract types.
 */

import { ApiClientError, thermalBankApi } from "../apiClient";
import type {
  AIForecastRequest,
  AIMatchRequest,
  AIMatchResult,
  AIOptimizeRequest,
  AIOptimizeResult,
  Factory,
  ForecastResult,
  Recommendation,
  RecommendationCategory,
  SimulationRequest,
  SimulationResult,
} from "../../types";

export class ApiNetworkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApiNetworkError";
  }
}

export class ApiTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs} ms`);
    this.name = "ApiTimeoutError";
  }
}

export async function withTimeout<T>(promise: Promise<T>, timeoutMs = 15000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ApiTimeoutError(timeoutMs)), timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } catch (err) {
    if (err instanceof ApiClientError || err instanceof ApiTimeoutError) {
      throw err;
    }
    throw new ApiNetworkError(err instanceof Error ? err.message : "Network request failed");
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export const aiApiService = {
  getFactories: (timeoutMs?: number): Promise<Factory[]> =>
    withTimeout(thermalBankApi.listFactories(), timeoutMs),

  matchHeat: (payload: AIMatchRequest, timeoutMs?: number): Promise<AIMatchResult> =>
    withTimeout(thermalBankApi.matchHeat(payload), timeoutMs),

  optimizeAllocation: (payload: AIOptimizeRequest, timeoutMs?: number): Promise<AIOptimizeResult> =>
    withTimeout(thermalBankApi.optimizeAllocation(payload), timeoutMs),

  forecastDemand: (payload: AIForecastRequest, timeoutMs?: number): Promise<ForecastResult> =>
    withTimeout(thermalBankApi.forecastDemand(payload), timeoutMs),

  getRecommendations: (category?: RecommendationCategory, timeoutMs?: number): Promise<Recommendation[]> =>
    withTimeout(thermalBankApi.listRecommendations(category), timeoutMs),

  runSimulation: (payload: SimulationRequest, timeoutMs?: number): Promise<SimulationResult> =>
    withTimeout(thermalBankApi.runSimulation(payload), timeoutMs),
};

export function isSimulationUnavailableError(err: unknown): boolean {
  if (err instanceof ApiClientError) {
    return err.status === 501 || err.payload.error_code === "NOT_IMPLEMENTED" || err.payload.error_code === "SIMULATION_UNAVAILABLE";
  }
  return false;
}
