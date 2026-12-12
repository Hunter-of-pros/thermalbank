import * as THREE from "three";
import type {
  ORCOperatingStatus,
  VisualizationFlow,
  VisualizationFlowStatus,
  VisualizationFlowType,
} from "../types";

/**
 * Deterministic visual encoding helpers for 3D rendering.
 * Consumes VisualizationData fields directly; performs zero thermal calculations.
 *
 * Visual Scaling Rule:
 * - Pipe radius (m): `0.45 + min(1.6, sqrt(power_kw) * 0.032)`
 * - Particle speed (curve cycles/sec): `0` if idle or `power_kw <= 0.1`,
 *   otherwise `0.12 + min(0.65, sqrt(power_kw) * 0.012)`
 */

export function isFlowActive(
  flow: Pick<VisualizationFlow, "flow_status" | "heat_flow_power_kw">,
): boolean {
  return flow.flow_status !== "idle" && flow.heat_flow_power_kw > 0.1;
}

export function temperatureToHexColor(temperatureC: number): string {
  if (temperatureC >= 350) return "#ff3b1f"; // High-grade heat
  if (temperatureC >= 240) return "#ff7b1c"; // Medium-high heat
  if (temperatureC >= 140) return "#ffb82e"; // Medium heat
  if (temperatureC >= 80) return "#38bdf8"; // Low-grade heat
  return "#94a3b8"; // Near-ambient / rejected
}

export function flowTypeColor(
  flowType: VisualizationFlowType,
  temperatureC: number,
  flowStatus: VisualizationFlowStatus = "active",
): string {
  if (flowStatus === "idle") {
    return "#475569"; // Inactive / unavailable connection
  }
  switch (flowType) {
    case "rejected":
      return "#94a3b8";
    case "to_orc":
      return "#a855f7";
    case "to_storage":
      return "#f97316";
    case "from_storage":
      return "#22d3ee";
    case "internal_reuse":
      return "#10b981";
    case "inter_factory_transfer":
    default:
      return temperatureToHexColor(temperatureC);
  }
}

/**
 * Thermal carrier particle color: warm orange/yellow for forward heat transfer,
 * cool blue for low-temperature/return loops, muted gray for rejected heat.
 */
export function flowParticleColor(
  flowType: VisualizationFlowType,
  temperatureC: number,
): string {
  if (flowType === "rejected") return "#cbd5e1";
  if (flowType === "from_storage" || temperatureC < 120) return "#38bdf8";
  if (temperatureC >= 300) return "#fbbf24"; // High-temp yellow-gold
  return "#fb923c"; // Warm orange heat pulse
}

export function flowStatusEmissiveIntensity(status: VisualizationFlowStatus): number {
  switch (status) {
    case "active":
      return 1.25;
    case "congested":
      return 1.75;
    case "loss_warning":
      return 1.5;
    case "idle":
    default:
      return 0.0;
  }
}

/**
 * Pipe visual radius scales monotonically with heat_flow_power_kw.
 */
export function flowPowerToPipeRadius(powerKw: number): number {
  const clamped = Math.max(0, powerKw);
  return 0.45 + Math.min(1.6, Math.sqrt(clamped) * 0.032);
}

/**
 * Particle velocity (curve progress per second) scales monotonically with heat_flow_power_kw.
 * Returns 0 when flow_status is "idle" or power <= 0.1 kW.
 */
export function flowPowerToParticleSpeed(
  powerKw: number,
  flowStatus: VisualizationFlowStatus = "active",
): number {
  if (flowStatus === "idle" || powerKw <= 0.1) return 0;
  return 0.12 + Math.min(0.65, Math.sqrt(powerKw) * 0.012);
}

export function orcStatusColor(status: ORCOperatingStatus): string {
  switch (status) {
    case "generating":
      return "#22c55e";
    case "overloaded":
      return "#ef4444";
    case "standby":
      return "#eab308";
    case "offline":
    default:
      return "#64748b";
  }
}

export function buildElevatedPipeCurve(
  source: { x_m: number; y_m: number; z_m: number },
  destination: { x_m: number; y_m: number; z_m: number },
  archHeight = 7.5,
  lateralOffset = 0,
): THREE.CatmullRomCurve3 {
  const start = new THREE.Vector3(source.x_m + lateralOffset, source.y_m + 5, source.z_m + lateralOffset);
  const end = new THREE.Vector3(
    destination.x_m + lateralOffset,
    destination.y_m + 5,
    destination.z_m + lateralOffset,
  );
  const mid = start.clone().lerp(end, 0.5);
  const dist = start.distanceTo(end);
  mid.y += Math.min(24, archHeight + dist * 0.04);

  const q1 = start.clone().lerp(mid, 0.55);
  const q3 = mid.clone().lerp(end, 0.45);
  return new THREE.CatmullRomCurve3([start, q1, mid, q3, end]);
}
