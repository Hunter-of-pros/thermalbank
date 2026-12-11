import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import {
  buildElevatedPipeCurve,
  flowPowerToParticleSpeed,
  flowPowerToPipeRadius,
  flowStatusEmissiveIntensity,
  flowTypeColor,
} from "../animations/flowVisuals";
import type { VisualizationFlow } from "../types";

interface HeatFlowPipeProps {
  flow: VisualizationFlow;
}

const PARTICLE_COUNT = 5;

/**
 * Insulated thermal pipe + animated energy pulses driven by VisualizationFlow.
 */
export function HeatFlowPipe({ flow }: HeatFlowPipeProps) {
  const particleRefs = useRef<Array<THREE.Mesh | null>>([]);
  const color = flowTypeColor(flow.flow_type, flow.temperature_c);
  const radius = flowPowerToPipeRadius(flow.heat_flow_power_kw);
  const speed = flowPowerToParticleSpeed(flow.heat_flow_power_kw);
  const emissiveIntensity = flowStatusEmissiveIntensity(flow.flow_status);

  const isInternalLoop =
    flow.flow_type === "internal_reuse" ||
    (flow.source_coordinates.x_m === flow.destination_coordinates.x_m &&
      flow.source_coordinates.z_m === flow.destination_coordinates.z_m &&
      flow.source_coordinates.y_m === flow.destination_coordinates.y_m);

  const curve = useMemo(() => {
    if (isInternalLoop) {
      const { x_m, y_m, z_m } = flow.source_coordinates;
      return new THREE.CatmullRomCurve3([
        new THREE.Vector3(x_m - 6, y_m + 6, z_m + 4),
        new THREE.Vector3(x_m + 4, y_m + 14, z_m + 8),
        new THREE.Vector3(x_m + 16, y_m + 6, z_m + 8),
      ]);
    }
    const arch = flow.flow_type === "rejected" ? 0 : 8.0;
    return buildElevatedPipeCurve(flow.source_coordinates, flow.destination_coordinates, arch);
  }, [flow.destination_coordinates, flow.flow_type, flow.source_coordinates, isInternalLoop]);

  const tubeGeometry = useMemo(
    () => new THREE.TubeGeometry(curve, 36, radius, 12, false),
    [curve, radius],
  );

  useFrame((state) => {
    if (speed <= 0) return;
    const elapsed = state.clock.elapsedTime;
    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      const mesh = particleRefs.current[i];
      if (!mesh) continue;
      const t = (elapsed * speed + i / PARTICLE_COUNT) % 1;
      const point = curve.getPointAt(t);
      mesh.position.copy(point);
    }
  });

  return (
    <group>
      {/* Insulated pipe casing */}
      <mesh geometry={tubeGeometry} castShadow>
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.22}
          transparent
          opacity={flow.flow_type === "rejected" ? 0.35 : 0.72}
          roughness={0.35}
          metalness={0.4}
        />
      </mesh>

      {/* Animated thermal energy carrier pulses */}
      {speed > 0 &&
        Array.from({ length: PARTICLE_COUNT }).map((_, index) => (
          <mesh
            key={index}
            ref={(el) => {
              particleRefs.current[index] = el;
            }}
          >
            <sphereGeometry args={[radius * 1.45, 12, 12]} />
            <meshStandardMaterial
              color="#ffffff"
              emissive={color}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
        ))}
    </group>
  );
}
