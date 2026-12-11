import type { ThreeEvent } from "@react-three/fiber";

interface HeatExchangerUnitProps {
  position?: [number, number, number];
  accentColor: string;
  isSelected?: boolean;
  onSelect?: () => void;
}

/**
 * Reusable, independently positionable and selectable shell-and-tube Heat Exchanger skid.
 */
export function HeatExchangerUnit({
  position = [16, 0, 8],
  accentColor,
  isSelected = false,
  onSelect,
}: HeatExchangerUnitProps) {
  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (!onSelect) return;
    event.stopPropagation();
    onSelect();
  };

  return (
    <group position={position} onClick={handleClick}>
      {/* Concrete plinth */}
      <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[8, 1.2, 6]} />
        <meshStandardMaterial
          color={isSelected ? "#1e3a8a" : "#334155"}
          emissive={isSelected ? accentColor : "#000000"}
          emissiveIntensity={isSelected ? 0.3 : 0}
          roughness={0.8}
        />
      </mesh>
      {/* Shell-and-tube heat exchanger drum */}
      <mesh position={[0, 3.0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[1.6, 1.6, 6.4, 20]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.75} roughness={0.25} />
      </mesh>
      {/* Thermal manifold collar */}
      <mesh position={[2.2, 3.0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[1.85, 1.85, 0.7, 20]} />
        <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={0.45} />
      </mesh>
      {isSelected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.15, 0]}>
          <ringGeometry args={[4.8, 5.5, 32]} />
          <meshBasicMaterial color={accentColor} />
        </mesh>
      )}
    </group>
  );
}
