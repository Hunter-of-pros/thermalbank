import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_UI_PREFERENCES,
  UI_PREFERENCES_STORAGE_KEY,
  loadUiPreferences,
  resetUiPreferences,
  saveUiPreferences,
  subscribeUiPreferences,
} from "@/lib/preferences";
import { ApiClientError, thermalBankApi } from "@/services/apiClient";
import { App } from "./App";

describe("ThermalBank Frontend Integration & Resilience", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    resetUiPreferences();
  });

  it("handles malformed JSON and throwing localStorage without crashing", () => {
    window.localStorage.setItem(UI_PREFERENCES_STORAGE_KEY, "{not-valid-json");
    expect(loadUiPreferences()).toEqual(DEFAULT_UI_PREFERENCES);

    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });

    const updated = saveUiPreferences({ sidebarCollapsedByDefault: true });
    expect(updated.sidebarCollapsedByDefault).toBe(true);
    expect(loadUiPreferences().sidebarCollapsedByDefault).toBe(true);

    const { unmount } = render(<App />);
    expect(screen.getAllByText(/ThermalBank|Overview/i).length).toBeGreaterThan(0);
    unmount();
  });

  it("synchronizes UI preferences across subscribers and resets immediately", () => {
    const snapshots: boolean[] = [];
    const unsubscribe = subscribeUiPreferences((prefs) => {
      snapshots.push(prefs.sidebarCollapsedByDefault);
    });

    saveUiPreferences({ sidebarCollapsedByDefault: true });
    resetUiPreferences();
    unsubscribe();

    expect(snapshots).toEqual([true, false]);
  });

  it("parses FastAPI 501 NOT_IMPLEMENTED payloads accurately in real API client", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          detail: {
            error_code: "NOT_IMPLEMENTED",
            message: "GET /factories scaffold stub.",
          },
        }),
        { status: 501, statusText: "Not Implemented" },
      ),
    );

    await expect(thermalBankApi.listFactories()).rejects.toMatchObject({
      name: "ApiClientError",
      status: 501,
      message: "HTTP 501: GET /factories scaffold stub.",
    } satisfies Partial<ApiClientError>);
  });

  it("extracts specific field validation messages from FastAPI 422 details.errors", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          error_code: "VALIDATION_ERROR",
          message: "Request validation failed.",
          details: {
            errors: [
              {
                loc: ["body", "recoverable_power_kw"],
                msg: "Value error, recoverable_power_kw cannot exceed thermal_power_kw",
              },
            ],
          },
        }),
        { status: 422, statusText: "Unprocessable Entity" },
      ),
    );

    await expect(thermalBankApi.getHealth()).rejects.toMatchObject({
      name: "ApiClientError",
      status: 422,
      message:
        "HTTP 422: recoverable_power_kw — Value error, recoverable_power_kw cannot exceed thermal_power_kw",
    } satisfies Partial<ApiClientError>);
  });
});
