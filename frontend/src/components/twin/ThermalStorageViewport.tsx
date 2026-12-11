import { Html, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { BatteryCharging, Layers, RotateCcw, Thermometer } from "lucide-react";
import * as React from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { Badge } from "@/components/ui/primitives";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { fmtEnergy, fmtPct, fmtPower, fmtTemp } from "@/lib/format";
import { humanize } from "@/lib/utils";
import type { StorageConfiguration, StorageSimulateResult } from "@/types";

interface ThermalStorageViewportProps {
  config: StorageConfiguration;
  simResult: StorageSimulateResult | null;
}

type TankPart = "vessel" | "medium" | "charge_valve" | "discharge_valve";

function detectWebGL(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    return Boolean(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch {
    return false;
  }
}

function FlowParticles({
  points,
  color,
  active,
  reducedMotion,
}: {
  points: [number, number, number][];
  color: string;
  active: boolean;
  reducedMotion: boolean;
}) {
  const count = 6;
  const ref = React.useRef<THREE.InstancedMesh | null>(null);
  const dummy = React.useMemo(() => new THREE.Object3D(), []);
  const curve = React.useMemo(
    () => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))),
    [points],
  );

  useFrame(({ clock }) => {
    if (!ref.current || !active || reducedMotion) return;
    const tBase = clock.getElapsedTime() * 0.35;
    for (let i = 0; i < count; i++) {
      const t = (i / count + tBase) % 1;
      dummy.position.copy(curve.getPointAt(t));
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  });

  if (!active) return null;
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]}>
      <sphereGeometry args={[0.075, 10, 10]} />
      <meshBasicMaterial color={color} />
    </instancedMesh>
  );
}

function CameraResetter({
  resetSignal,
  reducedMotion,
}: {
  resetSignal: number;
  reducedMotion: boolean;
}) {
  const controlsRef = React.useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();

  React.useEffect(() => {
    if (resetSignal === 0) return;
    camera.position.set(4.8, 3.6, 5.4);
    controlsRef.current?.target.set(0, 1.3, 0);
    controlsRef.current?.update();
  }, [resetSignal, camera, reducedMotion]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      minDistance={3.2}
      maxDistance={14}
      maxPolarAngle={Math.PI / 2.05}
      target={[0, 1.3, 0]}
    />
  );
}

export function ThermalStorageViewport({ config, simResult }: ThermalStorageViewportProps) {
  const reducedMotion = useReducedMotion();
  const [webGLSupported] = React.useState(detectWebGL);
  const [selectedPart, setSelectedPart] = React.useState<TankPart>("vessel");
  const [resetSignal, setResetSignal] = React.useState(0);

  const fillPct = simResult
    ? simResult.summary.fill_pct
    : config.capacity_kwh > 0
      ? (config.initial_energy_kwh / config.capacity_kwh) * 100
      : 0;
  const clampedFill = Math.max(0.05, Math.min(1, fillPct / 100));
  const tankHeight = 2.6;
  const fillHeight = tankHeight * clampedFill;

  const isCharging = Boolean(simResult && simResult.summary.total_charged_kwh > 0);
  const isDischarging = Boolean(simResult && simResult.summary.total_discharged_kwh > 0);

  return (
    <div className="relative h-[430px] w-full overflow-hidden rounded-lg border border-[#d5cfc2] bg-[#1c1f24]">
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-md border border-slate-700/80 bg-slate-950/85 p-1 backdrop-blur-md">
          {(
            [
              { id: "vessel", label: "Vessel & Insulation" },
              { id: "medium", label: "Storage Medium" },
              { id: "charge_valve", label: "Charge Line" },
              { id: "discharge_valve", label: "Discharge Line" },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedPart(p.id)}
              className={`rounded px-2.5 py-1 font-mono-tech text-[11px] transition-colors ${
                selectedPart === p.id
                  ? "bg-[#0f766e] text-white"
                  : "text-slate-300 hover:bg-slate-800"
              }`}
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setResetSignal((n) => n + 1)}
            className="inline-flex items-center gap-1 rounded px-2 py-1 font-mono-tech text-[11px] text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>

        <Badge tone={simResult ? "green" : "neutral"} className="font-mono-tech">
          {simResult ? `Simulated SoC ${fmtPct(fillPct)}` : `Initial SoC ${fmtPct(fillPct)}`}
        </Badge>
      </div>

      {!webGLSupported ? (
        <div className="flex h-full flex-col items-center justify-center p-6 text-center text-slate-300">
          <Layers className="mb-2 h-7 w-7 text-[#0f766e]" />
          <p className="font-display text-sm font-semibold">3D Thermal Storage Tank (WebGL Fallback)</p>
          <p className="mt-1 text-xs text-slate-400">
            {config.name} · {humanize(config.medium)} · SoC {fmtPct(fillPct)} · {fmtTemp(config.operating_temp_c)}
          </p>
        </div>
      ) : (
        <div className="absolute inset-0 h-full w-full">
        <Canvas
          shadows
          dpr={[1, 1.75]}
          camera={{ position: [4.8, 3.6, 5.4], fov: 40 }}
          className="h-full w-full"
          style={{ width: "100%", height: "100%", display: "block" }}
        >
          <color attach="background" args={["#1c1f24"]} />
          <ambientLight intensity={0.7} />
          <directionalLight position={[6, 10, 6]} intensity={1.3} castShadow />
          <directionalLight position={[-6, 4, -4]} intensity={0.45} color="#38bdf8" />

          <CameraResetter resetSignal={resetSignal} reducedMotion={reducedMotion} />

          {/* Concrete Pad */}
          <mesh position={[0, 0.08, 0]} receiveShadow>
            <cylinderGeometry args={[1.95, 2.05, 0.16, 32]} />
            <meshStandardMaterial color="#2b3038" roughness={0.85} />
          </mesh>

          {/* Outer Insulated Vessel */}
          <mesh
            position={[0, 0.16 + tankHeight / 2, 0]}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedPart("vessel");
            }}
          >
            <cylinderGeometry args={[1.18, 1.18, tankHeight, 32]} />
            <meshStandardMaterial
              color={selectedPart === "vessel" ? "#475569" : "#334155"}
              metalness={0.62}
              roughness={0.35}
            />
          </mesh>

          {/* Internal Medium Sight-Glass */}
          <mesh
            position={[0, 0.16 + fillHeight / 2, 1.2]}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedPart("medium");
            }}
          >
            <boxGeometry args={[0.26, fillHeight, 0.1]} />
            <meshStandardMaterial
              color="#ea580c"
              emissive="#ea580c"
              emissiveIntensity={selectedPart === "medium" ? 0.9 : 0.45}
            />
          </mesh>

          {/* Charge Pipe & Valve (Left, Molten Orange) */}
          <mesh
            position={[-1.75, 2.1, 0]}
            rotation={[0, 0, Math.PI / 2]}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedPart("charge_valve");
            }}
          >
            <cylinderGeometry args={[0.1, 0.1, 1.3, 16]} />
            <meshStandardMaterial color="#ea580c" metalness={0.5} roughness={0.4} />
          </mesh>
          <FlowParticles
            points={[
              [-2.5, 2.1, 0],
              [-1.15, 2.1, 0],
            ]}
            color="#fdba74"
            active={isCharging}
            reducedMotion={reducedMotion}
          />

          {/* Discharge Pipe & Valve (Right, Electric Blue) */}
          <mesh
            position={[1.75, 0.65, 0]}
            rotation={[0, 0, Math.PI / 2]}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedPart("discharge_valve");
            }}
          >
            <cylinderGeometry args={[0.1, 0.1, 1.3, 16]} />
            <meshStandardMaterial color="#0284c7" metalness={0.5} roughness={0.4} />
          </mesh>
          <FlowParticles
            points={[
              [1.15, 0.65, 0],
              [2.5, 0.65, 0],
            ]}
            color="#7dd3fc"
            active={isDischarging}
            reducedMotion={reducedMotion}
          />

          <Html position={[0, 3.2, 0]} center distanceFactor={12}>
            <div className="pointer-events-none whitespace-nowrap rounded border border-slate-700 bg-slate-950/90 px-2.5 py-1 text-center font-mono-tech text-[10px] text-slate-200">
              {config.name} · {fmtTemp(config.operating_temp_c)}
            </div>
          </Html>
        </Canvas>
        </div>
      )}

      {/* Selected Component Telemetry Overlay */}
      <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-700/80 bg-slate-950/90 px-3.5 py-2 text-xs text-slate-200 backdrop-blur-md">
        <div className="flex items-center gap-2">
          {selectedPart === "medium" || selectedPart === "vessel" ? (
            <Thermometer className="h-4 w-4 text-[#ea580c]" />
          ) : (
            <BatteryCharging className="h-4 w-4 text-[#0284c7]" />
          )}
          <span className="font-mono-tech">
            {selectedPart === "vessel" &&
              `Vessel & Insulation · Capacity ${fmtEnergy(config.capacity_kwh)} · Hourly Loss ${fmtPct(config.hourly_loss_pct)}`}
            {selectedPart === "medium" &&
              `Medium: ${humanize(config.medium)} · Operating Temp ${fmtTemp(config.operating_temp_c)} · SoC ${fmtPct(fillPct)}`}
            {selectedPart === "charge_valve" &&
              `Charge Line · Max ${fmtPower(config.max_charge_power_kw)} · Eff ${fmtPct(config.charge_efficiency_pct)}`}
            {selectedPart === "discharge_valve" &&
              `Discharge Line · Max ${fmtPower(config.max_discharge_power_kw)} · Eff ${fmtPct(config.discharge_efficiency_pct)}`}
          </span>
        </div>
        <span className="font-mono-tech text-[10.5px] text-slate-400">
          Drag to orbit · Scroll to zoom
        </span>
      </div>
    </div>
  );
}

export default ThermalStorageViewport;
