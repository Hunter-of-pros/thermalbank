import { Html } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import type { Factory3DNode, FactoryType } from "../types";

interface FactoryFacilityProps {
  node: Factory3DNode;
  isSelected: boolean;
  onSelect: (factoryId: string) => void;
}

const FACTORY_ACCENT: Record<FactoryType, string> = {
  cement: "#f59e0b",
  steel: "#ef4444",
  textile: "#38bdf8",
  food_processing: "#34d399",
};

function HeatExchangerSkid({ accent }: { accent: string }) {
  return (
    <group position={[16, 0, 8]}>
      {/* Concrete plinth */}
      <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[8, 1.2, 6]} />
        <meshStandardMaterial color="#334155" roughness={0.8} />
      </mesh>
      {/* Shell-and-tube heat exchanger drum */}
      <mesh position={[0, 3.0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[1.6, 1.6, 6.4, 20]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.75} roughness={0.25} />
      </mesh>
      {/* Thermal manifold collar */}
      <mesh position={[2.2, 3.0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[1.85, 1.85, 0.7, 20]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.45} />
      </mesh>
    </group>
  );
}

function CementPlantGeometry() {
  return (
    <group>
      {/* Preheater tower */}
      <mesh position={[-8, 14, -4]} castShadow receiveShadow>
        <boxGeometry args={[12, 28, 12]} />
        <meshStandardMaterial color="#64748b" roughness={0.75} />
      </mesh>
      {/* Rotary kiln drum */}
      <mesh position={[4, 5.5, -2]} rotation={[0, 0, Math.PI / 2 - 0.06]} castShadow>
        <cylinderGeometry args={[3.2, 3.2, 22, 24]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.4} />
      </mesh>
      {/* Twin clinker silos */}
      <mesh position={[-12, 10, 9]} castShadow>
        <cylinderGeometry args={[3.5, 3.5, 20, 20]} />
        <meshStandardMaterial color="#475569" roughness={0.7} />
      </mesh>
      <mesh position={[-4, 10, 9]} castShadow>
        <cylinderGeometry args={[3.5, 3.5, 20, 20]} />
        <meshStandardMaterial color="#475569" roughness={0.7} />
      </mesh>
      {/* Exhaust stack */}
      <mesh position={[-10, 20, -9]} castShadow>
        <cylinderGeometry args={[1.3, 1.9, 36, 16]} />
        <meshStandardMaterial color="#334155" roughness={0.8} />
      </mesh>
    </group>
  );
}

function SteelMillGeometry() {
  return (
    <group>
      {/* Main EAF meltshop hall */}
      <mesh position={[0, 8, 0]} castShadow receiveShadow>
        <boxGeometry args={[26, 16, 18]} />
        <meshStandardMaterial color="#3f4756" metalness={0.5} roughness={0.45} />
      </mesh>
      {/* High-bay furnace roof monitor */}
      <mesh position={[0, 17.5, 0]} castShadow>
        <boxGeometry args={[14, 4, 10]} />
        <meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={0.35} />
      </mesh>
      {/* Twin off-gas stacks */}
      <mesh position={[-7, 19, -7]} castShadow>
        <cylinderGeometry args={[1.6, 2.1, 30, 16]} />
        <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[7, 19, -7]} castShadow>
        <cylinderGeometry args={[1.6, 2.1, 30, 16]} />
        <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.4} />
      </mesh>
    </group>
  );
}

function TextileMillGeometry() {
  return (
    <group>
      {/* Main finishing & dyeing building */}
      <mesh position={[0, 5.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[24, 11, 16]} />
        <meshStandardMaterial color="#475569" roughness={0.65} />
      </mesh>
      {/* Sawtooth roof ridges */}
      {[-7, 0, 7].map((x) => (
        <mesh key={x} position={[x, 12.2, 0]} rotation={[0, 0, 0.3]} castShadow>
          <boxGeometry args={[5.5, 2.5, 15.5]} />
          <meshStandardMaterial color="#0284c7" roughness={0.5} />
        </mesh>
      ))}
      {/* Dyeing thermal buffer vats */}
      <mesh position={[-14, 4.5, -3]} castShadow>
        <cylinderGeometry args={[2.5, 2.5, 9, 18]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.25} />
      </mesh>
      <mesh position={[-14, 4.5, 4]} castShadow>
        <cylinderGeometry args={[2.5, 2.5, 9, 18]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.25} />
      </mesh>
    </group>
  );
}

function FoodProcessingGeometry() {
  return (
    <group>
      {/* Sanitary processing building */}
      <mesh position={[0, 5.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[22, 11, 15]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.35} metalness={0.2} />
      </mesh>
      {/* Pasteurization stainless silos */}
      {[-6, 0, 6].map((z) => (
        <mesh key={z} position={[-13.5, 7, z]} castShadow>
          <cylinderGeometry args={[2.2, 2.2, 14, 20]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.18} />
        </mesh>
      ))}
      {/* Rooftop HVAC / steam condenser */}
      <mesh position={[3, 12.2, 0]} castShadow>
        <boxGeometry args={[10, 2.5, 7]} />
        <meshStandardMaterial color="#10b981" roughness={0.45} />
      </mesh>
    </group>
  );
}

export function FactoryFacility({ node, isSelected, onSelect }: FactoryFacilityProps) {
  const accent = FACTORY_ACCENT[node.factory_type];

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    onSelect(node.factory_id);
  };

  return (
    <group
      position={[node.coordinates.x_m, node.coordinates.y_m, node.coordinates.z_m]}
      onClick={handleClick}
    >
      {/* Base concrete pad */}
      <mesh position={[0, 0.25, 0]} receiveShadow>
        <boxGeometry args={[42, 0.5, 32]} />
        <meshStandardMaterial
          color={isSelected ? "#1e3a8a" : "#1e293b"}
          emissive={isSelected ? accent : "#000000"}
          emissiveIntensity={isSelected ? 0.35 : 0}
          roughness={0.85}
        />
      </mesh>

      {/* Selection ring */}
      {isSelected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.65, 0]}>
          <ringGeometry args={[24, 26, 48]} />
          <meshBasicMaterial color={accent} />
        </mesh>
      )}

      {node.factory_type === "cement" && <CementPlantGeometry />}
      {node.factory_type === "steel" && <SteelMillGeometry />}
      {node.factory_type === "textile" && <TextileMillGeometry />}
      {node.factory_type === "food_processing" && <FoodProcessingGeometry />}

      {/* Attached Heat Exchanger Manifold */}
      <HeatExchangerSkid accent={accent} />

      {/* Live simulation telemetry label */}
      <Html position={[0, 25, 0]} center distanceFactor={210} style={{ pointerEvents: "none" }}>
        <div
          style={{
            background: "rgba(15, 23, 42, 0.88)",
            border: `1px solid ${isSelected ? accent : "rgba(148,163,184,0.35)"}`,
            borderRadius: "8px",
            padding: "6px 10px",
            color: "#f8fafc",
            fontSize: "11px",
            fontFamily: "ui-sans-serif, system-ui, sans-serif",
            whiteSpace: "nowrap",
            boxShadow: "0 4px 14px rgba(0,0,0,0.45)",
          }}
        >
          <div style={{ fontWeight: 700, color: accent }}>{node.name}</div>
          <div style={{ color: "#cbd5e1", marginTop: "2px" }}>
            Waste: {node.waste_heat_kw.toFixed(0)} kW | Demand: {node.demand_kw.toFixed(0)} kW
          </div>
        </div>
      </Html>
    </group>
  );
}
