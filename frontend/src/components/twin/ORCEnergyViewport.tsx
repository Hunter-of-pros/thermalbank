import { Html, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Cpu, Flame, Layers, RotateCcw, Zap } from "lucide-react";
import * as React from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { Badge } from "@/components/ui/primitives";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { fmtEnergy, fmtPct, fmtPower, fmtTemp } from "@/lib/format";
import { humanize } from "@/lib/utils";
import type { ORCConfiguration, ORCSimulateResult } from "@/types";

interface ORCEnergyViewportProps {
  config: ORCConfiguration;
  simResult: ORCSimulateResult | null;
}

type ORCPart = "evaporator" | "turbine" | "generator" | "condenser";
type CameraPreset = "orbit" | "turbine" | "condenser";

const PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  orbit: { pos: [5.4, 3.8, 5.8], target: [0, 0.8, 0] },
  turbine: { pos: [2.2, 2.2, 3.4], target: [0.3, 0.9, 0] },
  condenser: { pos: [-3.4, 2.6, 3.8], target: [-1.4, 0.8, 0.6] },
};

function detectWebGL(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    return Boolean(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch {
    return false;
  }
}

function ORCCameraController({
  preset,
  resetSignal,
}: {
  preset: CameraPreset;
  resetSignal: number;
}) {
  const controlsRef = React.useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();

  React.useEffect(() => {
    const cfg = PRESETS[preset];
    camera.position.set(...cfg.pos);
    controlsRef.current?.target.set(...cfg.target);
    controlsRef.current?.update();
  }, [preset, resetSignal, camera]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      minDistance={3}
      maxDistance={15}
      maxPolarAngle={Math.PI / 2.05}
    />
  );
}

function TurbineRotor({
  isOperating,
  reducedMotion,
}: {
  isOperating: boolean;
  reducedMotion: boolean;
}) {
  const rotorRef = React.useRef<THREE.Group | null>(null);

  useFrame((_, delta) => {
    if (rotorRef.current && isOperating && !reducedMotion) {
      rotorRef.current.rotation.x += delta * 6.5;
    }
  });

  return (
    <group ref={rotorRef} position={[0.15, 0.95, 0]}>
      <mesh rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.38, 0.07, 12, 24]} />
        <meshStandardMaterial
          color={isOperating ? "#15803d" : "#64748b"}
          emissive={isOperating ? "#22c55e" : "#000000"}
          emissiveIntensity={isOperating ? 0.75 : 0}
          metalness={0.7}
          roughness={0.3}
        />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.12, 0.12, 0.75, 16]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.22} />
      </mesh>
    </group>
  );
}

export function ORCEnergyViewport({ config, simResult }: ORCEnergyViewportProps) {
  const reducedMotion = useReducedMotion();
  const [webGLSupported] = React.useState(detectWebGL);
  const [selectedPart, setSelectedPart] = React.useState<ORCPart>("turbine");
  const [preset, setPreset] = React.useState<CameraPreset>("orbit");
  const [resetSignal, setResetSignal] = React.useState(0);

  const isOperating = Boolean(
    simResult &&
      (simResult.operating_status === "generating" ||
        simResult.operating_status === "overloaded"),
  );

  return (
    <div className="relative h-[430px] w-full overflow-hidden rounded-lg border border-[#d5cfc2] bg-[#1c1f24]">
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-md border border-slate-700/80 bg-slate-950/85 p-1 backdrop-blur-md">
          {(
            [
              { id: "orbit", label: "3D Orbit" },
              { id: "turbine", label: "Turbine & Gen" },
              { id: "condenser", label: "Condenser" },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(p.id)}
              className={`rounded px-2.5 py-1 font-mono-tech text-[11px] transition-colors ${
                preset === p.id
                  ? "bg-[#15803d] text-white"
                  : "text-slate-300 hover:bg-slate-800"
              }`}
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setPreset("orbit");
              setResetSignal((n) => n + 1);
            }}
            className="inline-flex items-center gap-1 rounded px-2 py-1 font-mono-tech text-[11px] text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>

        <Badge tone={isOperating ? "green" : "neutral"} className="font-mono-tech">
          {simResult
            ? `Status: ${humanize(simResult.operating_status)}`
            : config.is_enabled
              ? "Standby (Not Simulated)"
              : "Disabled in Config"}
        </Badge>
      </div>

      {!webGLSupported ? (
        <div className="flex h-full flex-col items-center justify-center p-6 text-center text-slate-300">
          <Layers className="mb-2 h-7 w-7 text-[#15803d]" />
          <p className="font-display text-sm font-semibold">3D ORC Turbine & Generator (WebGL Fallback)</p>
          <p className="mt-1 text-xs text-slate-400">
            {config.name} · Working Fluid {config.working_fluid.toUpperCase()} · Eff {fmtPct(config.electrical_efficiency_pct)}
          </p>
        </div>
      ) : (
        <div className="absolute inset-0 h-full w-full">
        <Canvas
          shadows
          dpr={[1, 1.75]}
          camera={{ position: PRESETS.orbit.pos, fov: 40 }}
          className="h-full w-full"
          style={{ width: "100%", height: "100%", display: "block" }}
        >
          <color attach="background" args={["#1c1f24"]} />
          <ambientLight intensity={0.7} />
          <directionalLight position={[6, 10, 6]} intensity={1.35} castShadow />
          <directionalLight position={[-6, 4, -4]} intensity={0.45} color="#38bdf8" />

          <ORCCameraController preset={preset} resetSignal={resetSignal} />

          {/* Skid Base */}
          <mesh position={[0, 0.08, 0]} receiveShadow>
            <boxGeometry args={[5.4, 0.16, 2.8]} />
            <meshStandardMaterial color="#2b3038" roughness={0.85} />
          </mesh>

          {/* Evaporator / Heat Input Drum (Molten Orange) */}
          <mesh
            position={[-1.35, 0.95, -0.3]}
            rotation={[0, 0, Math.PI / 2]}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedPart("evaporator");
            }}
          >
            <cylinderGeometry args={[0.46, 0.46, 1.65, 24]} />
            <meshStandardMaterial
              color={selectedPart === "evaporator" ? "#ea580c" : "#475569"}
              emissive="#ea580c"
              emissiveIntensity={selectedPart === "evaporator" ? 0.45 : 0.15}
              metalness={0.65}
              roughness={0.35}
            />
          </mesh>

          {/* Turbine Housing + Rotor */}
          <mesh
            position={[-0.25, 0.95, 0]}
            rotation={[0, 0, Math.PI / 2]}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedPart("turbine");
            }}
          >
            <cylinderGeometry args={[0.36, 0.48, 0.72, 24]} />
            <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.28} />
          </mesh>
          <TurbineRotor isOperating={isOperating} reducedMotion={reducedMotion} />

          {/* Electric Generator (Deep Forest Green) */}
          <mesh
            position={[1.25, 0.9, 0]}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedPart("generator");
            }}
          >
            <boxGeometry args={[1.35, 1.05, 0.98]} />
            <meshStandardMaterial
              color={selectedPart === "generator" ? "#15803d" : "#166534"}
              emissive="#15803d"
              emissiveIntensity={isOperating ? 0.35 : 0.08}
              metalness={0.55}
              roughness={0.4}
            />
          </mesh>

          {/* Air-Cooled Condenser (Rejected Heat) */}
          <mesh
            position={[-1.4, 0.75, 0.78]}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedPart("condenser");
            }}
          >
            <boxGeometry args={[1.5, 0.75, 0.72]} />
            <meshStandardMaterial
              color={selectedPart === "condenser" ? "#9a3412" : "#3b4252"}
              metalness={0.5}
              roughness={0.5}
            />
          </mesh>

          <Html position={[0, 2.35, 0]} center distanceFactor={13}>
            <div className="pointer-events-none whitespace-nowrap rounded border border-slate-700 bg-slate-950/90 px-2.5 py-1 text-center font-mono-tech text-[10px] text-slate-200">
              {config.name} · {config.working_fluid.toUpperCase()}
            </div>
          </Html>
        </Canvas>
        </div>
      )}

      {/* Equipment Inspector Strip */}
      <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-700/80 bg-slate-950/90 px-3.5 py-2 text-xs text-slate-200 backdrop-blur-md">
        <div className="flex items-center gap-2">
          {selectedPart === "evaporator" ? (
            <Flame className="h-4 w-4 text-[#ea580c]" />
          ) : selectedPart === "generator" ? (
            <Zap className="h-4 w-4 text-[#22c55e]" />
          ) : (
            <Cpu className="h-4 w-4 text-[#0284c7]" />
          )}
          <span className="font-mono-tech">
            {selectedPart === "evaporator" &&
              `Evaporator · Input Range ${fmtPower(config.min_thermal_input_kw)}–${fmtPower(config.max_thermal_input_kw)} · Min ${fmtTemp(config.min_input_temp_c)}`}
            {selectedPart === "turbine" &&
              `ORC Turbine · Working Fluid ${config.working_fluid.toUpperCase()} · Nominal ${fmtTemp(config.nominal_input_temp_c)}`}
            {selectedPart === "generator" &&
              (simResult
                ? `Generator · Net ${fmtEnergy(simResult.net_electricity_kwh)} · Gross ${fmtEnergy(simResult.gross_electricity_kwh)} · Eff ${fmtPct(simResult.effective_efficiency_pct)}`
                : `Generator · Nominal Eff ${fmtPct(config.electrical_efficiency_pct)} · Parasitic ${fmtPct(config.parasitic_load_pct)}`)}
            {selectedPart === "condenser" &&
              (simResult
                ? `Condenser · Rejected Heat ${fmtEnergy(simResult.rejected_heat_kwh)}`
                : `Condenser · Run standalone simulation to inspect rejected heat (kWh)`)}
          </span>
        </div>
        <span className="font-mono-tech text-[10.5px] text-slate-400">
          Click equipment to inspect
        </span>
      </div>
    </div>
  );
}

export default ORCEnergyViewport;
