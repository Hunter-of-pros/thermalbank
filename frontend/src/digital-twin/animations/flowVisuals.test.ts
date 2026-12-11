import { describe, expect, it } from "vitest";
import {
  buildElevatedPipeCurve,
  flowPowerToParticleSpeed,
  flowPowerToPipeRadius,
  flowTypeColor,
  orcStatusColor,
  temperatureToHexColor,
} from "./flowVisuals";

describe("flowVisuals deterministic encoders", () => {
  it("scales pipe radius and particle speed monotonically with power", () => {
    expect(flowPowerToParticleSpeed(0)).toBe(0);
    expect(flowPowerToParticleSpeed(500)).toBeGreaterThan(0);
    expect(flowPowerToParticleSpeed(2500)).toBeGreaterThan(flowPowerToParticleSpeed(500));
    expect(flowPowerToPipeRadius(2500)).toBeGreaterThan(flowPowerToPipeRadius(500));
  });

  it("maps temperature and flow types deterministically", () => {
    expect(temperatureToHexColor(420)).toBe("#ff3b1f");
    expect(temperatureToHexColor(180)).toBe("#ffb82e");
    expect(flowTypeColor("to_orc", 250)).toBe("#a855f7");
    expect(flowTypeColor("from_storage", 250)).toBe("#22d3ee");
    expect(flowTypeColor("rejected", 250)).toBe("#94a3b8");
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
