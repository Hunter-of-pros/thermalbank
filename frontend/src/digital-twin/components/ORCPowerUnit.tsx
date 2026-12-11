import { Html } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { orcStatusColor } from "../animations/flowVisuals";
import type { Coordinates, ORCOperatingStatus } from "../types";

interface ORCPowerUnitProps {
  coordinates: Coordinates;
  operatingStatus: ORCOperatingStatus;
  electricalOutputKw: number;
  isSelected: boolean;
  onSelect: () => void;
}

/**
 * ORC Electricity Generation Unit with animated turbine/condenser fans
 * driven directly by orc_operating_status and orc_electrical_output_kw.
 */
export function ORCPowerUnit({
  coordinates,
  operatingStatus,
  electricalOutputKw,
  isSelected,
  onSelect,
}: ORCPowerUnitProps) {
  const rotorRef = useRef<THREE.Group>(null);
  const fanRef = useRef<THREE.Group>(null);

  const isRunning = operatingStatus === "generating" || operatingStatus === "overloaded";
  const statusColor = orcStatusColor(operatingStatus);

  useFrame((_, delta) => {
    const speed = isRunning
      ? Math.min(12, 2.5 + Math.sqrt(Math.max(0, electricalOutputKw)) * 0.12)
      : operatingStatus === "standby"
        ? 0.4
        : 0;
    if (rotorRef.current) {
      rotorRef.current.rotation.x += delta * speed;
    }
    if (fanRef.current) {
      fanRef.current.rotation.y += delta * speed * 1.4;
    }
  });

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    onSelect();
  };

  return (
    <group
      position={[coordinates.x_m, coordinates.y_m, coordinates.z_m]}
      onClick={handleClick}
    >
      {/* Skid base */}
      <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
        <boxGeometry args={[20, 1.5, 13]} />
        <meshStandardMaterial color="#1e293b" roughness={0.75} />
      </mesh>

      {/* Evaporator heat-exchanger drum */}
      <mesh position={[-5, 4.2, -2.5]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[2.1, 2.1, 8, 24]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.25} />
      </mesh>

      {/* Turbine & electrical generator housing */}
      <mesh position={[4.5, 4.2, -2.5]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[2.4, 2.0, 7.5, 24]} />
        <meshStandardMaterial
          color="#334155"
          emissive={statusColor}
          emissiveIntensity={isRunning ? 0.35 : 0.05}
          metalness={0.65}
          roughness={0.3}
        />
      </mesh>

      {/* Spinning turbine shaft indicator */}
      <group ref={rotorRef} position={[8.6, 4.2, -2.5]}>
        <mesh>
          <boxGeometry args={[0.5, 3.6, 0.6]} />
          <meshStandardMaterial color={statusColor} emissive={statusColor} emissiveIntensity={0.8} />
        </mesh>
        <mesh>
          <boxGeometry args={[0.5, 0.6, 3.6]} />
          <meshStandardMaterial color={statusColor} emissive={statusColor} emissiveIntensity={0.8} />
        </mesh>
      </group>

      {/* Condenser air-cooler unit & spinning fan */}
      <mesh position={[0, 3.5, 3.2]} castShadow>
        <boxGeometry args={[14, 3.5, 4.5]} />
        <meshStandardMaterial color="#475569" roughness={0.6} />
      </mesh>
      <group ref={fanRef} position={[0, 5.6, 3.2]}>
        <mesh>
          <boxGeometry args={[4.2, 0.2, 0.6]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.8} />
        </mesh>
        <mesh>
          <boxGeometry args={[0.6, 0.2, 4.2]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.8} />
        </mesh>
      </group>

      {/* Status beacon */}
      <mesh position={[7.5, 8.2, -2.5]}>
        <sphereGeometry args={[0.9, 16, 16]} />
        <meshStandardMaterial color={statusColor} emissive={statusColor} emissiveIntensity={1.4} />
      </mesh>

      {isSelected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.25, 0]}>
          <ringGeometry args={[13.5, 14.8, 48]} />
          <meshBasicMaterial color={statusColor} />
        </mesh>
      )}

      <Html position={[0, 13.5, 0]} center distanceFactor={210} style={{ pointerEvents: "none" }}>
        <div
          style={{
            background: "rgba(15, 23, 42, 0.9)",
            border: `1px solid ${statusColor}`,
            borderRadius: "8px",
            padding: "6px 10px",
            color: "#f8fafc",
            fontSize: "11px",
            fontFamily: "ui-sans-serif, system-ui, sans-serif",
            whiteSpace: "nowrap",
          }}
        >
          <div style={{ fontWeight: 700, color: statusColor }}>
            ORC Unit ({operatingStatus.toUpperCase()})
          </div>
          <div>Output: {electricalOutputKw.toFixed(1)} kW</div>
        </div>
      </Html>
    </group>
  );
}
