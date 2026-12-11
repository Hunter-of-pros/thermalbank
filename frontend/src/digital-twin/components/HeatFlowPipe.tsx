import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  buildElevatedPipeCurve,
  flowParticleColor,
  flowPowerToParticleSpeed,
  flowPowerToPipeRadius,
  flowStatusEmissiveIntensity,
  flowTypeColor,
  isFlowActive,
} from "../animations/flowVisuals";
import type { VisualizationFlow } from "../types";

interface HeatFlowPipeProps {
  flow: VisualizationFlow;
  isSelected?: boolean;
  onSelect?: (flowId: string) => void;
}

const PARTICLE_COUNT = 5;
const RETURN_PARTICLE_COUNT = 3;

/**
 * Insulated thermal supply pipe (plus cool blue return line for inter-factory transfers)
 * with simulation-driven particle animation and inactive/warning visual states.
 */
export function HeatFlowPipe({ flow, isSelected = false, onSelect }: HeatFlowPipeProps) {
  const particleRefs = useRef<Array<THREE.Mesh | null>>([]);
  const returnParticleRefs = useRef<Array<THREE.Mesh | null>>([]);
  const scratchPoint = useMemo(() => new THREE.Vector3(), []);

  const active = isFlowActive(flow);
  const pipeColor = flowTypeColor(flow.flow_type, flow.temperature_c, flow.flow_status);
  const particleColor = flowParticleColor(flow.flow_type, flow.temperature_c);
  const radius = flowPowerToPipeRadius(flow.heat_flow_power_kw);
  const speed = flowPowerToParticleSpeed(flow.heat_flow_power_kw, flow.flow_status);
  const emissiveIntensity = flowStatusEmissiveIntensity(flow.flow_status);

  const isInternalLoop =
    flow.flow_type === "internal_reuse" ||
    (flow.source_coordinates.x_m === flow.destination_coordinates.x_m &&
      flow.source_coordinates.z_m === flow.destination_coordinates.z_m &&
      flow.source_coordinates.y_m === flow.destination_coordinates.y_m);

  const hasCoolReturn = flow.flow_type === "inter_factory_transfer";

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

  const returnCurve = useMemo(() => {
    if (!hasCoolReturn) return null;
    return buildElevatedPipeCurve(
      flow.destination_coordinates,
      flow.source_coordinates,
      5.5,
      2.6,
    );
  }, [flow.destination_coordinates, flow.source_coordinates, hasCoolReturn]);

  const tubeGeometry = useMemo(
    () => new THREE.TubeGeometry(curve, 36, radius, 12, false),
    [curve, radius],
  );

  const returnTubeGeometry = useMemo(
    () => (returnCurve ? new THREE.TubeGeometry(returnCurve, 32, Math.max(0.32, radius * 0.65), 10, false) : null),
    [returnCurve, radius],
  );

  useEffect(() => () => tubeGeometry.dispose(), [tubeGeometry]);
  useEffect(() => () => returnTubeGeometry?.dispose(), [returnTubeGeometry]);

  const midPoint = useMemo(() => curve.getPointAt(0.5), [curve]);

  useFrame((state) => {
    if (!active || speed <= 0) return;
    const elapsed = state.clock.elapsedTime;
    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      const mesh = particleRefs.current[i];
      if (!mesh) continue;
      const t = (elapsed * speed + i / PARTICLE_COUNT) % 1;
      curve.getPointAt(t, scratchPoint);
      mesh.position.copy(scratchPoint);
    }
    if (returnCurve) {
      const returnSpeed = speed * 0.7;
      for (let i = 0; i < RETURN_PARTICLE_COUNT; i += 1) {
        const mesh = returnParticleRefs.current[i];
        if (!mesh) continue;
        const t = (elapsed * returnSpeed + i / RETURN_PARTICLE_COUNT) % 1;
        returnCurve.getPointAt(t, scratchPoint);
        mesh.position.copy(scratchPoint);
      }
    }
  });

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (!onSelect) return;
    event.stopPropagation();
    onSelect(flow.flow_id);
  };

  return (
    <group onClick={handleClick}>
      {/* Insulated primary heat supply pipe */}
      <mesh geometry={tubeGeometry} castShadow>
        <meshStandardMaterial
          color={isSelected ? "#ffffff" : pipeColor}
          emissive={pipeColor}
          emissiveIntensity={active ? (isSelected ? 0.65 : 0.25) : 0.02}
          transparent
          opacity={!active ? 0.35 : flow.flow_type === "rejected" ? 0.4 : 0.78}
          roughness={0.35}
          metalness={0.45}
        />
      </mesh>

      {/* Parallel cool blue return line for inter-factory thermal loops */}
      {returnTubeGeometry && (
        <mesh geometry={returnTubeGeometry}>
          <meshStandardMaterial
            color={active ? "#2563eb" : "#334155"}
            emissive={active ? "#38bdf8" : "#000000"}
            emissiveIntensity={active ? 0.18 : 0}
            transparent
            opacity={active ? 0.55 : 0.25}
            roughness={0.4}
            metalness={0.4}
          />
        </mesh>
      )}

      {/* Mid-span valve/flange collar indicating inactive or warning status */}
      {(!active || flow.flow_status === "loss_warning" || flow.flow_status === "congested" || isSelected) && (
        <mesh position={midPoint}>
          <sphereGeometry args={[radius * 1.9, 14, 14]} />
          <meshStandardMaterial
            color={
              isSelected
                ? "#38bdf8"
                : !active
                  ? "#64748b"
                  : flow.flow_status === "congested"
                    ? "#ef4444"
                    : "#f59e0b"
            }
            emissive={
              isSelected
                ? "#38bdf8"
                : !active
                  ? "#000000"
                  : flow.flow_status === "congested"
                    ? "#ef4444"
                    : "#f59e0b"
            }
            emissiveIntensity={active ? 0.9 : 0}
          />
        </mesh>
      )}

      {/* Animated warm orange/yellow heat-flow particles (active flows only) */}
      {active &&
        speed > 0 &&
        Array.from({ length: PARTICLE_COUNT }).map((_, index) => (
          <mesh
            key={`fwd-${index}`}
            ref={(el) => {
              particleRefs.current[index] = el;
            }}
          >
            <sphereGeometry args={[radius * 1.45, 12, 12]} />
            <meshStandardMaterial
              color="#fffbeb"
              emissive={particleColor}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
        ))}

      {/* Cool blue return pulses */}
      {active &&
        speed > 0 &&
        returnCurve &&
        Array.from({ length: RETURN_PARTICLE_COUNT }).map((_, index) => (
          <mesh
            key={`ret-${index}`}
            ref={(el) => {
              returnParticleRefs.current[index] = el;
            }}
          >
            <sphereGeometry args={[Math.max(0.45, radius * 0.95), 10, 10]} />
            <meshStandardMaterial
              color="#e0f2fe"
              emissive="#38bdf8"
              emissiveIntensity={0.9}
            />
          </mesh>
        ))}
    </group>
  );
}
