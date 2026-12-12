import { describe, expect, it } from "vitest";
import { normalizeApiBaseUrl, resolveFrontendConfig } from "./env";

describe("frontend runtime environment resolution", () => {
  it("normalizes Render root URLs and full /api/v1 URLs cleanly", () => {
    expect(normalizeApiBaseUrl("https://thermalbank-api.onrender.com")).toBe(
      "https://thermalbank-api.onrender.com/api/v1",
    );
    expect(normalizeApiBaseUrl("https://thermalbank-api.onrender.com/")).toBe(
      "https://thermalbank-api.onrender.com/api/v1",
    );
    expect(normalizeApiBaseUrl("https://thermalbank-api.onrender.com/api/v1/")).toBe(
      "https://thermalbank-api.onrender.com/api/v1",
    );
  });

  it("never falls back to localhost or mock mode in production builds", () => {
    const missingProd = resolveFrontendConfig({
      PROD: true,
      VITE_USE_MOCK: "true",
      VITE_API_BASE_URL: "",
    });
    expect(missingProd.isProd).toBe(true);
    expect(missingProd.isMockMode).toBe(false);
    expect(missingProd.apiBaseUrl).toBeNull();
    expect(missingProd.configError).toMatch(/VITE_API_BASE_URL/i);

    const configuredProd = resolveFrontendConfig({
      PROD: true,
      VITE_API_BASE_URL: "https://thermalbank-api.onrender.com",
    });
    expect(configuredProd.apiBaseUrl).toBe("https://thermalbank-api.onrender.com/api/v1");
    expect(configuredProd.configError).toBeNull();
    expect(configuredProd.isMockMode).toBe(false);
  });

  it("defaults cleanly to localhost:8000 in local dev and honors explicit mock flag", () => {
    const dev = resolveFrontendConfig({ PROD: false });
    expect(dev.apiBaseUrl).toBe("http://localhost:8000/api/v1");
    expect(dev.isMockMode).toBe(false);
    expect(dev.configError).toBeNull();

    const devMock = resolveFrontendConfig({ PROD: false, VITE_USE_MOCK: "true" });
    expect(devMock.isMockMode).toBe(true);
  });
});
