import { OrbitControls } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import * as THREE from "three";

interface CameraAndLightingRigProps {
  enableDamping?: boolean;
}

/**
 * Reusable camera rig, OrbitControls, and three-point industrial park lighting.
 * Keeps renderer & PerspectiveCamera dimensions synchronized on resize and fullscreen changes.
 */
export function CameraAndLightingRig({ enableDamping = true }: CameraAndLightingRigProps) {
  const { camera, gl, size } = useThree();

  useEffect(() => {
    const syncProjection = () => {
      const width = gl.domElement.parentElement?.clientWidth || size.width;
      const height = gl.domElement.parentElement?.clientHeight || size.height;
      if (width > 0 && height > 0) {
        gl.setSize(width, height, false);
        if (camera instanceof THREE.PerspectiveCamera) {
          camera.aspect = width / height;
          camera.updateProjectionMatrix();
        }
      }
    };

    const handleChange = () => {
      syncProjection();
      requestAnimationFrame(syncProjection);
    };

    document.addEventListener("fullscreenchange", handleChange);
    document.addEventListener("webkitfullscreenchange", handleChange);
    window.addEventListener("resize", syncProjection);

    return () => {
      document.removeEventListener("fullscreenchange", handleChange);
      document.removeEventListener("webkitfullscreenchange", handleChange);
      window.removeEventListener("resize", syncProjection);
    };
  }, [camera, gl, size.height, size.width]);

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
