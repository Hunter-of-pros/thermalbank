import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DigitalTwinPanel } from "@/components/twin/DigitalTwinPanel";
import type { SimulationResult } from "@/types";

let sceneMountCount = 0;

vi.mock("@/digital-twin/scenes/IndustrialParkScene", () => ({
  IndustrialParkScene: ({
    visualization,
    showRejectedHeat,
  }: {
    visualization: SimulationResult["visualization"];
    showRejectedHeat?: boolean;
  }) => {
    React.useEffect(() => {
      sceneMountCount += 1;
    }, []);
    return (
      <div data-testid="industrial-park-scene-mock">
        <span data-testid="scene-fill">{visualization ? visualization.storage_fill_pct : "none"}</span>
        <span data-testid="scene-rejected">{String(Boolean(showRejectedHeat))}</span>
      </div>
    );
  },
}));

const SAMPLE_RESULT: SimulationResult = {
  simulation_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
  scenario_name: "Judges Demo 24h Run",
  status: "completed",
  created_at: "2026-12-12T01:25:00Z",
  settings: {
    duration_hours: 24,
    timestep_hours: 1,
    ambient_temp_c: 28,
    internal_reuse_priority_pct: 100,
    pipe_loss_per_100m_pct: 1.5,
    min_temp_approach_c: 15,
    electricity_price_usd_per_kwh: 0.12,
    fuel_price_usd_per_kwh_thermal: 0.05,
    co2_emission_factor_kg_per_kwh_thermal: 0.22,
    co2_emission_factor_kg_per_kwh_electric: 0.45,
    optimization_mode: "rule_based",
  },
  energy_balance: {
    total_waste_heat_kwh: 18000,
    total_recoverable_heat_kwh: 12500,
    unrecoverable_heat_kwh: 5500,
    internal_reuse_kwh: 3100,
    transferred_heat_sent_kwh: 4400,
    transferred_heat_delivered_kwh: 4200,
    transfer_losses_kwh: 200,
    storage_charged_kwh: 3850,
    storage_discharged_kwh: 1200,
    storage_losses_kwh: 150,
    storage_net_delta_kwh: 2500,
    orc_thermal_input_kwh: 2800,
    electricity_generated_kwh: 1800,
    orc_rejected_heat_kwh: 1000,
    rejected_heat_kwh: 650,
    conservation_residual_kwh: 0,
    is_balanced: true,
    energy_savings_usd: 940,
    co2_avoided_kg: 3200,
  },
  allocations: [],
  transfers: [],
  storage_state: {
    storage_id: "44444444-4444-4444-8444-444444444401",
    initial_energy_kwh: 5350,
    final_energy_kwh: 7850,
    fill_pct: 78.5,
    total_charged_kwh: 3850,
    total_discharged_kwh: 1200,
    total_losses_kwh: 150,
  },
  orc_state: {
    orc_id: "55555555-5555-4555-8555-555555555501",
    operating_status: "generating",
    thermal_input_kwh: 2800,
    net_electricity_kwh: 1800,
    rejected_heat_kwh: 1000,
    average_efficiency_pct: 16.5,
  },
  timestep_series: [],
  visualization: {
    simulation_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
    timestamp: "2026-12-12T01:25:00Z",
    storage_fill_pct: 78.5,
    storage_energy_kwh: 7850,
    storage_coordinates: { x_m: 0, y_m: 0, z_m: 0 },
    orc_operating_status: "generating",
    orc_electrical_output_kw: 75,
    orc_coordinates: { x_m: 30, y_m: 0, z_m: -20 },
    factories: [],
    flows: [],
  },
};

function setFullscreenElement(el: Element | null) {
  Object.defineProperty(document, "fullscreenElement", {
    configurable: true,
    value: el,
  });
}

describe("DigitalTwinPanel Fullscreen Simulation", () => {
  afterEach(() => {
    cleanup();
    sceneMountCount = 0;
    setFullscreenElement(null);
    vi.restoreAllMocks();
  });

  it("expands the 3D container without remounting, displays live SimulationResult overlay, and exits cleanly", async () => {
    render(
      <DigitalTwinPanel
        visualization={SAMPLE_RESULT.visualization}
        simulationResult={SAMPLE_RESULT}
      />,
    );

    const enterBtn = screen.getByRole("button", { name: "Enter Fullscreen" });
    expect(enterBtn.getAttribute("title")).toBe("Enter Fullscreen");
    expect(sceneMountCount).toBe(1);
    expect(screen.queryByTestId("fullscreen-sim-overlay")).toBeNull();

    const container = screen.getByTestId("digital-twin-container");
    expect(container.className).toContain("h-[520px]");

    const requestFullscreenMock = vi.fn(async () => {
      setFullscreenElement(container);
      document.dispatchEvent(new Event("fullscreenchange"));
    });
    Object.defineProperty(container, "requestFullscreen", {
      configurable: true,
      value: requestFullscreenMock,
    });

    const exitFullscreenMock = vi.fn(async () => {
      setFullscreenElement(null);
      document.dispatchEvent(new Event("fullscreenchange"));
    });
    Object.defineProperty(document, "exitFullscreen", {
      configurable: true,
      value: exitFullscreenMock,
    });

    fireEvent.click(enterBtn);

    await waitFor(() => expect(requestFullscreenMock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByTestId("fullscreen-sim-overlay")).toBeTruthy());

    expect(container.className).toContain("h-screen w-screen");
    expect(sceneMountCount).toBe(1);

    const overlay = screen.getByTestId("fullscreen-sim-overlay");
    expect(overlay.textContent).toContain("Judges Demo 24h Run");
    expect(overlay.textContent).toContain("24 h");
    expect(overlay.textContent).toContain("12.5 MWh");
    expect(overlay.textContent).toContain("4.2 MWh");
    expect(overlay.textContent).toContain("78.5%");
    expect(overlay.textContent).toContain("7.9 MWh");
    expect(overlay.textContent).toContain("1.8 MWh");
    expect(overlay.textContent).toContain("650 kWh");
    expect(overlay.textContent).toContain("Balanced");

    // Exit via Exit Fullscreen button
    const exitBtn = screen.getByRole("button", { name: "Exit Fullscreen" });
    fireEvent.click(exitBtn);

    await waitFor(() => expect(exitFullscreenMock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByTestId("fullscreen-sim-overlay")).toBeNull());
    expect(container.className).toContain("h-[520px]");
    expect(sceneMountCount).toBe(1);

    // Re-enter and exit via browser Escape (fullscreenchange -> null)
    fireEvent.click(enterBtn);
    await waitFor(() => expect(screen.getByTestId("fullscreen-sim-overlay")).toBeTruthy());

    act(() => {
      setFullscreenElement(null);
      document.dispatchEvent(new Event("fullscreenchange"));
    });
    await waitFor(() => expect(screen.queryByTestId("fullscreen-sim-overlay")).toBeNull());
    expect(sceneMountCount).toBe(1);
  });

  it("handles browser fullscreen rejection gracefully and removes listeners on unmount", async () => {
    const removeSpy = vi.spyOn(document, "removeEventListener");

    const { unmount } = render(
      <DigitalTwinPanel
        visualization={SAMPLE_RESULT.visualization}
        simulationResult={SAMPLE_RESULT}
      />,
    );

    const container = screen.getByTestId("digital-twin-container");
    Object.defineProperty(container, "requestFullscreen", {
      configurable: true,
      value: vi.fn().mockRejectedValue(new Error("Permission denied")),
    });

    fireEvent.click(screen.getByRole("button", { name: "Enter Fullscreen" }));

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain("Unable to enter fullscreen mode (Permission denied)"),
    );
    expect(screen.queryByTestId("fullscreen-sim-overlay")).toBeNull();

    unmount();
    expect(removeSpy.mock.calls.some(([ev]) => ev === "fullscreenchange")).toBe(true);
  });
});
