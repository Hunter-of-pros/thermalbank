import { Html } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import type { Coordinates } from "../types";

interface ThermalStorageTankProps {
  coordinates: Coordinates;
  fillPct: number;
  energyKwh: number;
  isCharging: boolean;
  isDischarging: boolean;
  isSelected: boolean;
  onSelect: () => void;
}

/**
 * Central thermal storage tank whose animated fill height, level gauge,
 * and charge/discharge wave rings reflect simulation storage results.
 */
export function ThermalStorageTank({
  coordinates,
  fillPct,
  energyKwh,
  isCharging,
  isDischarging,
  isSelected,
  onSelect,
}: ThermalStorageTankProps) {
  const fillMeshRef = useRef<THREE.Mesh>(null);
  const pulseRingRef = useRef<THREE.Mesh>(null);
  const transferWaveRef = useRef<THREE.Mesh>(null);
  const targetRatio = THREE.MathUtils.clamp(fillPct / 100, 0.02, 1.0);
  const maxLiquidHeight = 16;

  useFrame((state, delta) => {
    if (fillMeshRef.current) {
      const currentY = fillMeshRef.current.scale.y;
      const nextY = THREE.MathUtils.lerp(currentY, targetRatio, Math.min(1, delta * 3));
      fillMeshRef.current.scale.y = nextY;
      fillMeshRef.current.position.y = 2 + (maxLiquidHeight * nextY) / 2;
    }
    if (pulseRingRef.current) {
      const active = isCharging || isDischarging;
      const pulse = active ? 1 + 0.08 * Math.sin(state.clock.elapsedTime * 4) : 1;
      pulseRingRef.current.scale.set(pulse, pulse, 1);
    }
    if (transferWaveRef.current && (isCharging || isDischarging)) {
      const phase = (state.clock.elapsedTime * 0.8) % 1;
      // Charging moves downward into tank; discharging moves upward out of tank
      const travel = isCharging ? 1 - phase : phase;
      transferWaveRef.current.position.y = 2.5 + travel * (maxLiquidHeight - 1);
    }
  });

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    onSelect();
  };

  const tankColor = isDischarging ? "#22d3ee" : isCharging ? "#fb923c" : "#f59e0b";
  const modeLabel = isCharging && isDischarging
    ? "CYCLING"
    : isCharging
      ? "CHARGING"
      : isDischarging
        ? "DISCHARGING"
        : "STANDBY";

  return (
    <group
      position={[coordinates.x_m, coordinates.y_m, coordinates.z_m]}
      onClick={handleClick}
    >
      {/* Concrete foundation */}
      <mesh position={[0, 1, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[10.5, 11.2, 2, 32]} />
        <meshStandardMaterial color="#334155" roughness={0.85} />
      </mesh>

      {/* Transparent outer insulated cutaway shell */}
      <mesh position={[0, 10, 0]} castShadow>
        <cylinderGeometry args={[8.5, 8.5, 16, 32]} />
        <meshStandardMaterial
          color="#64748b"
          transparent
          opacity={0.28}
          metalness={0.5}
          roughness={0.2}
        />
      </mesh>

      {/* External 25/50/75/100% level sight-gauge rings */}
      {[0.25, 0.5, 0.75, 1.0].map((mark) => (
        <mesh key={mark} position={[0, 2 + maxLiquidHeight * mark, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[8.65, 0.12, 8, 36]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.3} />
        </mesh>
      ))}

      {/* Animated internal thermal fluid column */}
      <mesh ref={fillMeshRef} position={[0, 2 + (maxLiquidHeight * targetRatio) / 2, 0]}>
        <cylinderGeometry args={[7.7, 7.7, maxLiquidHeight, 32]} />
        <meshStandardMaterial
          color={tankColor}
          emissive={tankColor}
          emissiveIntensity={isCharging || isDischarging ? 0.65 : 0.25}
          roughness={0.3}
        />
      </mesh>

      {/* Animated charge/discharge thermal wave ring */}
      {(isCharging || isDischarging) && (
        <mesh ref={transferWaveRef} position={[0, 10, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[8.9, 0.26, 10, 36]} />
          <meshStandardMaterial
            color="#fffbeb"
            emissive={tankColor}
            emissiveIntensity={1.4}
          />
        </mesh>
      )}

      {/* Domed top cap */}
      <mesh position={[0, 18.2, 0]} castShadow>
        <sphereGeometry args={[8.5, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.65} roughness={0.3} />
      </mesh>

      {/* Activity & selection ring */}
      <mesh ref={pulseRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.3, 0]}>
        <ringGeometry args={[11.8, 13.0, 48]} />
        <meshBasicMaterial color={isSelected ? "#38bdf8" : tankColor} />
      </mesh>

      <Html position={[0, 25, 0]} center distanceFactor={210} style={{ pointerEvents: "none" }}>
        <div
          style={{
            background: "rgba(15, 23, 42, 0.9)",
            border: `1px solid ${tankColor}`,
            borderRadius: "8px",
            padding: "6px 10px",
            color: "#f8fafc",
            fontSize: "11px",
            fontFamily: "ui-sans-serif, system-ui, sans-serif",
            whiteSpace: "nowrap",
          }}
        >
          <div style={{ fontWeight: 700, color: tankColor }}>
            Thermal Storage Bank ({modeLabel})
          </div>
          <div>
            Fill: {fillPct.toFixed(1)}% ({energyKwh.toFixed(0)} kWh)
          </div>
        </div>
      </Html>
    </group>
  );
}
