import { OrbitControls } from "@react-three/drei";

interface CameraAndLightingRigProps {
  enableDamping?: boolean;
}

/**
 * Reusable camera rig, OrbitControls, and three-point industrial park lighting.
 */
export function CameraAndLightingRig({ enableDamping = true }: CameraAndLightingRigProps) {
  return (
    <>
      <ambientLight intensity={0.55} />
      <hemisphereLight args={["#bae6fd", "#1e293b", 0.5]} />
      <directionalLight
        castShadow
        position={[160, 220, 140]}
        intensity={1.35}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-280}
        shadow-camera-right={280}
        shadow-camera-top={280}
        shadow-camera-bottom={-280}
        shadow-camera-near={10}
        shadow-camera-far={700}
      />

      <OrbitControls
        makeDefault
        enableDamping={enableDamping}
        dampingFactor={0.08}
        minDistance={45}
        maxDistance={480}
        maxPolarAngle={Math.PI / 2 - 0.04}
      />
    </>
  );
}
