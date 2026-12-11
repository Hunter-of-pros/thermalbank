import { describe, it, expect, vi, beforeEach } from "vitest";
import { ApiClientError } from "../../apiClient";
import { ApiNetworkError, ApiTimeoutError, aiApiService, isSimulationUnavailableError, withTimeout } from "../index";

describe("aiApiService", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("handles successful factory list response", async () => {
    const mockFactories = [{ id: "1", name: "Sim Cement", factory_type: "cement", role: "supplier" }];
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockFactories,
      }),
    );

    const res = await aiApiService.getFactories();
    expect(res).toEqual(mockFactories);
  });

  it("throws ApiClientError on HTTP 501 and detects SIMULATION_UNAVAILABLE", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 501,
        statusText: "Not Implemented",
        json: async () => ({ error_code: "NOT_IMPLEMENTED", message: "Simulation stub" }),
      }),
    );

    await expect(aiApiService.getRecommendations()).rejects.toBeInstanceOf(ApiClientError);
    try {
      await aiApiService.getRecommendations();
    } catch (err) {
      expect(isSimulationUnavailableError(err)).toBe(true);
    }
  });

  it("throws ApiNetworkError on fetch rejection", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(aiApiService.getFactories()).rejects.toBeInstanceOf(ApiNetworkError);
  });

  it("throws ApiTimeoutError when request exceeds timeout", async () => {
    const neverResolving = new Promise<never>(() => {});
    await expect(withTimeout(neverResolving, 10)).rejects.toBeInstanceOf(ApiTimeoutError);
  });
});
