import { describe, expect, it } from "vitest";
import {
  buildElevatedPipeCurve,
  flowParticleColor,
  flowPowerToParticleSpeed,
  flowPowerToPipeRadius,
  flowTypeColor,
  isFlowActive,
  orcStatusColor,
  temperatureToHexColor,
} from "./flowVisuals";

describe("flowVisuals deterministic encoders", () => {
  it("scales pipe radius and particle speed monotonically with power and halts when idle", () => {
    expect(flowPowerToParticleSpeed(0)).toBe(0);
    expect(flowPowerToParticleSpeed(1500, "idle")).toBe(0);
    expect(flowPowerToParticleSpeed(500, "active")).toBeGreaterThan(0);
    expect(flowPowerToParticleSpeed(2500, "active")).toBeGreaterThan(
      flowPowerToParticleSpeed(500, "active"),
    );
    expect(flowPowerToPipeRadius(2500)).toBeGreaterThan(flowPowerToPipeRadius(500));
    expect(isFlowActive({ flow_status: "idle", heat_flow_power_kw: 1200 })).toBe(false);
    expect(isFlowActive({ flow_status: "active", heat_flow_power_kw: 1200 })).toBe(true);
  });

  it("maps temperature, flow types, and warm/cool particle colors deterministically", () => {
    expect(temperatureToHexColor(420)).toBe("#ff3b1f");
    expect(temperatureToHexColor(180)).toBe("#ffb82e");
    expect(flowTypeColor("to_orc", 250)).toBe("#a855f7");
    expect(flowTypeColor("from_storage", 250)).toBe("#22d3ee");
    expect(flowTypeColor("rejected", 250)).toBe("#94a3b8");
    expect(flowTypeColor("inter_factory_transfer", 340, "idle")).toBe("#475569");
    expect(flowParticleColor("inter_factory_transfer", 340)).toBe("#fbbf24");
    expect(flowParticleColor("inter_factory_transfer", 220)).toBe("#fb923c");
    expect(flowParticleColor("from_storage", 200)).toBe("#38bdf8");
  });

  it("maps ORC operating status colors and pipe curves", () => {
    expect(orcStatusColor("generating")).toBe("#22c55e");
    expect(orcStatusColor("overloaded")).toBe("#ef4444");
    const curve = buildElevatedPipeCurve(
      { x_m: -100, y_m: 0, z_m: -50 },
      { x_m: 100, y_m: 0, z_m: 50 },
    );
    expect(curve.getPointAt(0.5).y).toBeGreaterThan(5);
  });
});
