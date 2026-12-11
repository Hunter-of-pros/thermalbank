import { Grid } from "@react-three/drei";

/**
 * Virtual industrial eco-park ground plane, utility hub pad, and spatial grid.
 */
export function IndustrialEnvironment() {
  return (
    <>
      <color attach="background" args={["#0b1220"]} />
      <fog attach="fog" args={["#0b1220", 350, 1100]} />

      {/* Base Industrial Site Ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, 0]} receiveShadow>
        <planeGeometry args={[900, 900]} />
        <meshStandardMaterial color="#111a2c" roughness={0.95} metalness={0.05} />
      </mesh>

      {/* Central Utility Hub Pad */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[10, 0.02, -5]} receiveShadow>
        <circleGeometry args={[48, 48]} />
        <meshStandardMaterial color="#1a263b" roughness={0.85} metalness={0.15} />
      </mesh>

      <Grid
        position={[0, 0.05, 0]}
        args={[600, 600]}
        cellSize={15}
        cellThickness={0.5}
        cellColor="#1e3a5f"
        sectionSize={60}
        sectionThickness={1}
        sectionColor="#334155"
        fadeDistance={550}
        fadeStrength={1.2}
      />
    </>
  );
}
