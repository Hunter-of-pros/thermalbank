import { Grid, Html, OrbitControls } from "@react-three/drei";
import { Canvas, type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import {
  ArrowUpRight,
  Compass,
  Crosshair,
  Flame,
  Layers,
  RotateCcw,
  Thermometer,
  X,
  Zap,
} from "lucide-react";
import * as React from "react";
import { Link } from "react-router-dom";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { Badge } from "@/components/ui/primitives";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { fmtEnergy, fmtPct, fmtPower, fmtTemp } from "@/lib/format";
import { cn, humanize } from "@/lib/utils";
import { isMockMode } from "@/services";
import type {
  Coordinates,
  DigitalTwinCanvasProps,
  Factory3DNode,
  VisualizationFlow,
} from "@/types";

const SCALE = 0.08; // 1 site meter = 0.08 scene units
const COOLING_BAY_COORDS: Coordinates = { x_m: 65, y_m: 0, z_m: -48 };

function toScene(c: Coordinates, yOffset = 0): [number, number, number] {
  return [c.x_m * SCALE, c.y_m * SCALE + yOffset, c.z_m * SCALE];
}

function detectWebGLSupport(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl")),
    );
  } catch {
    return false;
  }
}

function getFlowColor(flow: VisualizationFlow): string {
  if (flow.flow_type === "rejected") return "#ea580c"; // Muted orange-red for rejected heat
  if (flow.temperature_c >= 300) return "#f59e0b"; // Controlled amber for high-temp energy
  if (flow.flow_type === "to_storage" || flow.flow_type === "from_storage") return "#22d3ee";
  return "#14b8a6"; // Electric teal for useful recovered heat
}

function getNodeRoleAccent(node: Factory3DNode): {
  hex: string;
  roleLabel: string;
} {
  if (node.waste_heat_kw > 0 && node.demand_kw > 0) {
    return { hex: "#22d3ee", roleLabel: "Prosumer" };
  }
  if (node.waste_heat_kw > 0) {
    return { hex: "#f59e0b", roleLabel: "Heat Source" };
  }
  return { hex: "#14b8a6", roleLabel: "Heat Destination" };
}

type CameraPreset = "isometric" | "plan" | "core";

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  isometric: { pos: [0, 14.5, 19.5], target: [0, 0.4, 0.8] },
  plan: { pos: [0, 24.5, 0.01], target: [0, 0, 0.5] },
  core: { pos: [6.2, 6.2, 8.4], target: [1.2, 0.8, -0.8] },
};

/* ---------- Smooth Camera & Orbit Controller ---------- */
function CameraController({
  preset,
  focusCoords,
  resetSignal,
  reducedMotion,
}: {
  preset: CameraPreset;
  focusCoords: Coordinates | null;
  resetSignal: number;
  reducedMotion: boolean;
}) {
  const controlsRef = React.useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();
  const animatingRef = React.useRef(false);
  const desiredPosRef = React.useRef(new THREE.Vector3(...CAMERA_PRESETS.isometric.pos));
  const desiredTargetRef = React.useRef(new THREE.Vector3(...CAMERA_PRESETS.isometric.target));

  React.useEffect(() => {
    if (focusCoords) {
      const [fx, , fz] = toScene(focusCoords);
      desiredTargetRef.current.set(fx, 0.8, fz);
      desiredPosRef.current.set(fx + 5.6, 7.6, fz + 8.6);
    } else {
      const cfg = CAMERA_PRESETS[preset];
      desiredTargetRef.current.set(...cfg.target);
      desiredPosRef.current.set(...cfg.pos);
    }

    if (reducedMotion) {
      camera.position.copy(desiredPosRef.current);
      controlsRef.current?.target.copy(desiredTargetRef.current);
      controlsRef.current?.update();
      animatingRef.current = false;
    } else {
      animatingRef.current = true;
    }
  }, [preset, focusCoords, resetSignal, camera, reducedMotion]);

  useFrame((_, delta) => {
    if (!animatingRef.current || !controlsRef.current) return;
    const step = Math.min(1, delta * 4.5);
    camera.position.lerp(desiredPosRef.current, step);
    controlsRef.current.target.lerp(desiredTargetRef.current, step);
    controlsRef.current.update();

    if (
      camera.position.distanceTo(desiredPosRef.current) < 0.06 &&
      controlsRef.current.target.distanceTo(desiredTargetRef.current) < 0.06
    ) {
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      minDistance={5}
      maxDistance={36}
      maxPolarAngle={Math.PI / 2.08}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
}

/* ---------- Heat Exchanger Skid Sub-Assembly ---------- */
function HeatExchangerSkid({
  position,
  accentColor,
}: {
  position: [number, number, number];
  accentColor: string;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.9, 0.16, 0.56]} />
        <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.3, -0.11]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.13, 0.13, 0.74, 16]} />
        <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.32} />
      </mesh>
      <mesh position={[0, 0.3, 0.13]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.11, 0.11, 0.7, 16]} />
        <meshStandardMaterial
          color={accentColor}
          emissive={accentColor}
          emissiveIntensity={0.28}
          metalness={0.6}
          roughness={0.35}
        />
      </mesh>
    </group>
  );
}

/* ---------- Architectural Factory Compound ---------- */
function FactoryCompound({
  node,
  isSelected,
  isHovered,
  onHover,
  onSelect,
}: {
  node: Factory3DNode;
  isSelected: boolean;
  isHovered: boolean;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
}) {
  const [x, , z] = toScene(node.coordinates);
  const { hex: accentHex, roleLabel } = getNodeRoleAccent(node);
  const activeHighlight = isSelected || isHovered;

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onHover(node.factory_id);
    document.body.style.cursor = "pointer";
  };

  const handlePointerOut = () => {
    onHover(null);
    document.body.style.cursor = "auto";
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect(node.factory_id);
  };

  const shortName = node.name.replace(" (Simulated)", "");

  return (
    <group
      position={[x, 0, z]}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      {/* Concrete Foundation Pad */}
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <boxGeometry args={[4.2, 0.12, 3.4]} />
        <meshStandardMaterial
          color={activeHighlight ? "#1b2a40" : "#131d2e"}
          metalness={0.25}
          roughness={0.82}
        />
      </mesh>

      {/* Role & Selection Perimeter Frame */}
      <mesh position={[0, 0.13, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.25, activeHighlight ? 2.45 : 2.33, 4]} />
        <meshBasicMaterial
          color={isSelected ? "#22d3ee" : accentHex}
          transparent
          opacity={activeHighlight ? 0.92 : 0.42}
        />
      </mesh>

      {/* Distinct Industrial Architecture per FactoryType */}
      {node.factory_type === "cement" && (
        <group>
          {/* Preheater Tower */}
          <mesh position={[-1.05, 1.55, -0.45]} castShadow receiveShadow>
            <boxGeometry args={[1.15, 2.9, 1.15]} />
            <meshStandardMaterial color="#334155" metalness={0.35} roughness={0.68} />
          </mesh>
          {/* Rotary Kiln Drum */}
          <mesh
            position={[0.25, 0.72, -0.45]}
            rotation={[0, 0, Math.PI / 2 - 0.05]}
            castShadow
          >
            <cylinderGeometry args={[0.34, 0.34, 1.85, 20]} />
            <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.38} />
          </mesh>
          {/* Twin Industrial Chimneys */}
          {[-1.35, -0.75].map((cx, i) => (
            <group key={cx} position={[cx, 0, 0.75]}>
              <mesh position={[0, 1.85 - i * 0.25, 0]} castShadow>
                <cylinderGeometry args={[0.14, 0.24, 3.5 - i * 0.5, 16]} />
                <meshStandardMaterial color="#475569" metalness={0.45} roughness={0.55} />
              </mesh>
              <mesh position={[0, 3.58 - i * 0.5, 0]}>
                <cylinderGeometry args={[0.15, 0.15, 0.12, 16]} />
                <meshStandardMaterial
                  color="#f59e0b"
                  emissive="#f59e0b"
                  emissiveIntensity={0.85}
                />
              </mesh>
            </group>
          ))}
          {/* Raw Meal Silo */}
          <mesh position={[1.25, 1.05, 0.55]} castShadow>
            <cylinderGeometry args={[0.48, 0.48, 1.9, 20]} />
            <meshStandardMaterial color="#3b495e" metalness={0.4} roughness={0.6} />
          </mesh>
        </group>
      )}

      {node.factory_type === "steel" && (
        <group>
          {/* High-Bay EAF Meltshop */}
          <mesh position={[-0.35, 1.1, -0.2]} castShadow receiveShadow>
            <boxGeometry args={[2.35, 1.95, 1.75]} />
            <meshStandardMaterial color="#283548" metalness={0.55} roughness={0.5} />
          </mesh>
          {/* Clerestory Roof Monitor */}
          <mesh position={[-0.35, 2.22, -0.2]} castShadow>
            <boxGeometry args={[1.65, 0.34, 0.72]} />
            <meshStandardMaterial
              color="#334155"
              emissive="#f59e0b"
              emissiveIntensity={0.18}
            />
          </mesh>
          {/* Off-Gas Quench Tower & Stack */}
          <mesh position={[1.25, 1.75, -0.55]} castShadow>
            <cylinderGeometry args={[0.18, 0.28, 3.3, 16]} />
            <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.42} />
          </mesh>
          <mesh position={[1.25, 3.42, -0.55]}>
            <cylinderGeometry args={[0.19, 0.19, 0.12, 16]} />
            <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.9} />
          </mesh>
          {/* Scrap Preheating Bay */}
          <mesh position={[0.55, 0.62, 0.9]} castShadow>
            <boxGeometry args={[1.45, 1.0, 0.85]} />
            <meshStandardMaterial color="#1e293b" metalness={0.45} roughness={0.6} />
          </mesh>
        </group>
      )}

      {node.factory_type === "textile" && (
        <group>
          {/* Multi-Bay Sawtooth Finishing Halls */}
          {[-0.95, 0, 0.95].map((bx) => (
            <group key={bx} position={[bx, 0, -0.15]}>
              <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.88, 1.2, 2.1]} />
                <meshStandardMaterial color="#2b3a4f" metalness={0.35} roughness={0.62} />
              </mesh>
              <mesh position={[0, 1.42, 0]} rotation={[0, 0, 0.24]} castShadow>
                <boxGeometry args={[0.86, 0.28, 2.06]} />
                <meshStandardMaterial
                  color="#38bdf8"
                  emissive="#0ea5e9"
                  emissiveIntensity={0.14}
                  metalness={0.5}
                  roughness={0.35}
                />
              </mesh>
            </group>
          ))}
          {/* Process Water Header Tank */}
          <mesh position={[-1.35, 0.85, 1.08]} castShadow>
            <cylinderGeometry args={[0.32, 0.32, 1.45, 18]} />
            <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.35} />
          </mesh>
        </group>
      )}

      {node.factory_type === "food_processing" && (
        <group>
          {/* Hygienic Processing Hall */}
          <mesh position={[-0.45, 0.82, -0.25]} castShadow receiveShadow>
            <boxGeometry args={[2.2, 1.4, 1.85]} />
            <meshStandardMaterial color="#334155" metalness={0.38} roughness={0.52} />
          </mesh>
          {/* Stainless Pasteurization & Retort Silos */}
          {[0.95, 1.48].map((sx, idx) => (
            <mesh key={sx} position={[sx, 0.95 - idx * 0.12, -0.45 + idx * 0.65]} castShadow>
              <cylinderGeometry args={[0.26, 0.26, 1.65 - idx * 0.24, 18]} />
              <meshStandardMaterial color="#64748b" metalness={0.82} roughness={0.24} />
            </mesh>
          ))}
          {/* Sterilization Steam Header */}
          <mesh position={[-0.45, 1.62, -0.25]} castShadow>
            <boxGeometry args={[1.3, 0.24, 0.65]} />
            <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.5} />
          </mesh>
        </group>
      )}

      {/* Dedicated Heat Exchanger Skid */}
      <HeatExchangerSkid position={[1.25, 0.12, 1.02]} accentColor={accentHex} />

      {/* Crisp Floating Telemetry Tag */}
      <Html position={[0, 3.95, 0]} center distanceFactor={22} zIndexRange={[10, 0]}>
        <button
          type="button"
          onClick={() => onSelect(node.factory_id)}
          className={cn(
            "pointer-events-auto flex flex-col items-start rounded-md border px-2.5 py-1.5 text-left backdrop-blur-md transition-all",
            isSelected
              ? "border-cyan-400 bg-slate-950/95 shadow-[0_0_18px_rgba(34,211,238,0.38)]"
              : isHovered
                ? "border-teal-400/70 bg-slate-900/95"
                : "border-slate-700/85 bg-slate-950/80 hover:border-slate-500",
          )}
        >
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: accentHex }}
            />
            <span className="font-display text-[11px] font-semibold text-white">
              {shortName}
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-2 whitespace-nowrap font-mono-tech text-[9.5px] text-slate-300">
            <span className="text-slate-400">{roleLabel}</span>
            {node.waste_heat_kw > 0 && (
              <span className="text-amber-300">Out {fmtPower(node.waste_heat_kw)}</span>
            )}
            {node.demand_kw > 0 && (
              <span className="text-cyan-300">In {fmtPower(node.demand_kw)}</span>
            )}
          </div>
        </button>
      </Html>
    </group>
  );
}

/* ---------- Central Thermal Storage Bank ---------- */
function ThermalStorageComplex({
  coordinates,
  fillPct,
  energyKwh,
}: {
  coordinates: Coordinates;
  fillPct: number;
  energyKwh: number;
}) {
  const [x, , z] = toScene(coordinates);
  const clampedFill = Math.max(0.05, Math.min(1, fillPct / 100));
  const tankHeight = 2.5;
  const fillHeight = tankHeight * clampedFill;

  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.07, 0]} receiveShadow>
        <cylinderGeometry args={[1.55, 1.65, 0.14, 28]} />
        <meshStandardMaterial color="#131d2e" metalness={0.3} roughness={0.8} />
      </mesh>

      {/* Main Insulated Cylindrical Vessel */}
      <mesh position={[0, 0.14 + tankHeight / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.02, 1.02, tankHeight, 28]} />
        <meshStandardMaterial color="#1e293b" metalness={0.62} roughness={0.36} />
      </mesh>

      {/* Structural Stiffening Rings */}
      {[0.7, 1.45, 2.2].map((ry) => (
        <mesh key={ry} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.04, 0.03, 10, 32]} />
          <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.3} />
        </mesh>
      ))}

      {/* Dynamic Vertical Sight-Glass Fill Indicator */}
      <mesh position={[0, 0.14 + fillHeight / 2, 1.04]}>
        <boxGeometry args={[0.16, fillHeight, 0.08]} />
        <meshStandardMaterial
          color="#14b8a6"
          emissive="#22d3ee"
          emissiveIntensity={0.85}
        />
      </mesh>

      {/* Crown Dome */}
      <mesh position={[0, 0.14 + tankHeight, 0]} castShadow>
        <sphereGeometry args={[1.02, 24, 12, 0, Math.PI * 2, 0, Math.PI / 3]} />
        <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.35} />
      </mesh>

      <Html position={[0, 3.45, 0]} center distanceFactor={22} zIndexRange={[8, 0]}>
        <div className="pointer-events-none whitespace-nowrap rounded-md border border-cyan-500/40 bg-slate-950/85 px-2 py-1 text-center backdrop-blur-md">
          <p className="font-display text-[10.5px] font-semibold text-cyan-300">
            Central Thermal Bank
          </p>
          <p className="font-mono-tech text-[9.5px] text-slate-300">
            SoC {fmtPct(fillPct)} · {fmtEnergy(energyKwh)}
          </p>
        </div>
      </Html>
    </group>
  );
}

/* ---------- Central ORC Turbine & Cooling / Rejection Bay ---------- */
function ORCPowerComplex({
  coordinates,
  status,
  electricalKw,
  showRejectedHeat,
  reducedMotion,
}: {
  coordinates: Coordinates;
  status: DigitalTwinCanvasProps["visualization"] extends infer V
    ? V extends { orc_operating_status: infer S }
      ? S
      : string
    : string;
  electricalKw: number;
  showRejectedHeat: boolean;
  reducedMotion: boolean;
}) {
  const [x, , z] = toScene(coordinates);
  const [cx, , cz] = toScene(COOLING_BAY_COORDS);
  const rotorRef = React.useRef<THREE.Mesh | null>(null);
  const isOperating = status === "generating" || status === "overloaded";

  useFrame((_, delta) => {
    if (rotorRef.current && isOperating && !reducedMotion) {
      rotorRef.current.rotation.x += delta * 5.2;
    }
  });

  return (
    <>
      {/* ORC Turbine & Generator Skid */}
      <group position={[x, 0, z]}>
        <mesh position={[0, 0.06, 0]} receiveShadow>
          <boxGeometry args={[2.5, 0.12, 1.7]} />
          <meshStandardMaterial color="#131d2e" metalness={0.3} roughness={0.8} />
        </mesh>
        {/* Evaporator Drum */}
        <mesh position={[-0.5, 0.65, -0.25]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.32, 0.32, 1.15, 20]} />
          <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.32} />
        </mesh>
        {/* Generator Housing */}
        <mesh position={[0.55, 0.52, 0.2]} castShadow>
          <boxGeometry args={[0.95, 0.78, 0.74]} />
          <meshStandardMaterial color="#0f766e" metalness={0.55} roughness={0.4} />
        </mesh>
        {/* Rotating Turbine Coupling Ring */}
        <mesh
          ref={rotorRef}
          position={[0, 0.52, 0.2]}
          rotation={[0, Math.PI / 2, 0]}
          castShadow
        >
          <torusGeometry args={[0.28, 0.055, 10, 20]} />
          <meshStandardMaterial
            color={isOperating ? "#10b981" : "#64748b"}
            emissive={isOperating ? "#10b981" : "#000000"}
            emissiveIntensity={isOperating ? 0.8 : 0}
          />
        </mesh>

        <Html position={[0, 1.85, 0]} center distanceFactor={22} zIndexRange={[8, 0]}>
          <div className="pointer-events-none whitespace-nowrap rounded-md border border-emerald-500/40 bg-slate-950/85 px-2 py-1 text-center backdrop-blur-md">
            <p className="font-display text-[10.5px] font-semibold text-emerald-300">
              ORC Power Block
            </p>
            <p className="font-mono-tech text-[9.5px] text-slate-300">
              {humanize(String(status))} · {fmtPower(electricalKw)}e
            </p>
          </div>
        </Html>
      </group>

      {/* Air-Cooled Condenser & Heat-Rejection Area */}
      <group position={[cx, 0, cz]}>
        <mesh position={[0, 0.05, 0]} receiveShadow>
          <boxGeometry args={[2.3, 0.1, 1.6]} />
          <meshStandardMaterial color="#161f30" roughness={0.85} />
        </mesh>
        {[-0.55, 0.55].map((fx) =>
          [-0.38, 0.38].map((fz) => (
            <group key={`${fx}-${fz}`} position={[fx, 0.42, fz]}>
              <mesh castShadow>
                <boxGeometry args={[0.92, 0.58, 0.62]} />
                <meshStandardMaterial color="#273449" metalness={0.5} roughness={0.55} />
              </mesh>
              <mesh position={[0, 0.31, 0]}>
                <cylinderGeometry args={[0.24, 0.24, 0.05, 16]} />
                <meshStandardMaterial
                  color={showRejectedHeat ? "#ea580c" : "#475569"}
                  emissive={showRejectedHeat ? "#ea580c" : "#000000"}
                  emissiveIntensity={showRejectedHeat ? 0.55 : 0}
                />
              </mesh>
            </group>
          )),
        )}
        {showRejectedHeat && (
          <Html position={[0, 1.45, 0]} center distanceFactor={24} zIndexRange={[6, 0]}>
            <div className="pointer-events-none whitespace-nowrap rounded border border-orange-500/35 bg-slate-950/80 px-1.5 py-0.5 font-mono-tech text-[9px] text-orange-300">
              Condenser Rejection Bay
            </div>
          </Html>
        )}
      </group>
    </>
  );
}

/* ---------- Elevated Thermal Pipeline + Instanced Flow Particles ---------- */
function ThermalFlowPipeline({
  flow,
  isHighlighted,
  reducedMotion,
}: {
  flow: VisualizationFlow;
  isHighlighted: boolean;
  reducedMotion: boolean;
}) {
  const colorHex = getFlowColor(flow);
  const particleCount = 9;
  const instancedRef = React.useRef<THREE.InstancedMesh | null>(null);
  const dummy = React.useMemo(() => new THREE.Object3D(), []);

  const { curve, tubeGeo, speed, particleRadius } = React.useMemo(() => {
    const [sx, , sz] = toScene(flow.source_coordinates);
    const [dx, , dz] = toScene(flow.destination_coordinates);
    const elev = flow.flow_type === "rejected" ? 0.38 : 0.72;
    const midX = (sx + dx) / 2;
    const midZ = (sz + dz) / 2;

    const pts = [
      new THREE.Vector3(sx, 0.36, sz),
      new THREE.Vector3(sx * 0.75 + midX * 0.25, elev, sz * 0.75 + midZ * 0.25),
      new THREE.Vector3(midX, elev + 0.14, midZ),
      new THREE.Vector3(dx * 0.75 + midX * 0.25, elev, dz * 0.75 + midZ * 0.25),
      new THREE.Vector3(dx, 0.36, dz),
    ];

    const c = new THREE.CatmullRomCurve3(pts);
    const powerNorm = Math.min(1, Math.max(0.15, flow.heat_flow_power_kw / 3600));
    const pipeRadius = 0.045 + powerNorm * 0.055;
    const geo = new THREE.TubeGeometry(c, 36, pipeRadius, 8, false);
    const spd = 0.1 + powerNorm * 0.18;

    return {
      curve: c,
      tubeGeo: geo,
      speed: spd,
      particleRadius: pipeRadius * 1.45,
    };
  }, [flow]);

  React.useEffect(() => {
    return () => {
      tubeGeo.dispose();
    };
  }, [tubeGeo]);

  // Position particles initially (and animate when reducedMotion is false)
  const updateParticles = React.useCallback(
    (timeSec: number) => {
      const mesh = instancedRef.current;
      if (!mesh) return;
      for (let i = 0; i < particleCount; i++) {
        const offset = i / particleCount;
        const t =
          flow.flow_status === "idle"
            ? offset
            : (offset + timeSec * speed) % 1;
        const pos = curve.getPointAt(t);
        dummy.position.copy(pos);
        const scale = isHighlighted ? 1.25 : 1.0;
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    [curve, dummy, flow.flow_status, isHighlighted, speed],
  );

  React.useEffect(() => {
    updateParticles(0);
  }, [updateParticles]);

  useFrame(({ clock }) => {
    if (reducedMotion || flow.flow_status === "idle") return;
    updateParticles(clock.getElapsedTime());
  });

  return (
    <group>
      <mesh geometry={tubeGeo}>
        <meshStandardMaterial
          color={colorHex}
          emissive={colorHex}
          emissiveIntensity={isHighlighted ? 0.55 : 0.22}
          metalness={0.5}
          roughness={0.35}
          transparent
          opacity={isHighlighted ? 0.92 : 0.62}
        />
      </mesh>
      <instancedMesh ref={instancedRef} args={[undefined, undefined, particleCount]}>
        <sphereGeometry args={[particleRadius, 10, 10]} />
        <meshBasicMaterial color={isHighlighted ? "#ffffff" : colorHex} />
      </instancedMesh>
    </group>
  );
}

/* ---------- Graceful 2D CAD Schematic Fallback (when WebGL unavailable) ---------- */
function SchematicFallback({
  visualization,
  selectedFactoryId,
  onSelectFactory,
  showRejectedHeat,
}: {
  visualization: DigitalTwinCanvasProps["visualization"];
  selectedFactoryId: string | null;
  onSelectFactory?: (id: string) => void;
  showRejectedHeat: boolean;
}) {
  if (!visualization) {
    return (
      <div className="flex h-full min-h-[420px] flex-col items-center justify-center p-6 text-center text-slate-400">
        <Layers className="mb-2 h-7 w-7 text-teal-400" />
        <p className="font-display text-sm font-semibold text-slate-200">
          Industrial Park Standby Schematic
        </p>
        <p className="mt-1 max-w-md text-xs text-slate-400">
          No simulation visualization stream loaded yet. Run a thermodynamic simulation to render park thermal flows.
        </p>
      </div>
    );
  }

  const mapCoord = (c: Coordinates) => ({
    cx: 260 + c.x_m * 1.45,
    cy: 190 + c.z_m * 1.35,
  });

  const visibleFlows = visualization.flows.filter(
    (f) => showRejectedHeat || f.flow_type !== "rejected",
  );

  return (
    <div className="flex h-full min-h-[420px] flex-col justify-between p-4">
      <svg
        viewBox="0 0 520 380"
        className="h-full w-full rounded-md border border-slate-800/80 bg-slate-950/70"
        role="img"
        aria-label="2D industrial park thermal schematic"
      >
        {visibleFlows.map((flow) => {
          const s = mapCoord(flow.source_coordinates);
          const d = mapCoord(flow.destination_coordinates);
          return (
            <line
              key={flow.flow_id}
              x1={s.cx}
              y1={s.cy}
              x2={d.cx}
              y2={d.cy}
              stroke={getFlowColor(flow)}
              strokeWidth={Math.max(2, Math.min(5, flow.heat_flow_power_kw / 800))}
              strokeDasharray={flow.flow_type === "rejected" ? "5 4" : undefined}
              opacity={0.85}
            />
          );
        })}

        {visualization.factories.map((node) => {
          const { cx, cy } = mapCoord(node.coordinates);
          const { hex } = getNodeRoleAccent(node);
          const selected = selectedFactoryId === node.factory_id;
          return (
            <g
              key={node.factory_id}
              className="cursor-pointer"
              onClick={() => onSelectFactory?.(node.factory_id)}
            >
              <circle
                cx={cx}
                cy={cy}
                r={selected ? 18 : 14}
                fill="#0f172a"
                stroke={selected ? "#22d3ee" : hex}
                strokeWidth={selected ? 3 : 2}
              />
              <text
                x={cx}
                y={cy + 28}
                textAnchor="middle"
                fill="#e2e8f0"
                fontSize="10"
                fontFamily="Space Grotesk, sans-serif"
              >
                {node.name.replace(" (Simulated)", "")}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ---------- Exported Interactive 3D Command Park Viewport ---------- */
export function CommandParkViewport({
  visualization,
  selectedFactoryId = null,
  onSelectFactory,
  showRejectedHeat = true,
  isLoading = false,
}: DigitalTwinCanvasProps) {
  const reducedMotion = useReducedMotion();
  const [webGLSupported] = React.useState<boolean>(() => detectWebGLSupport());
  const [hoveredFactoryId, setHoveredFactoryId] = React.useState<string | null>(null);
  const [preset, setPreset] = React.useState<CameraPreset>("isometric");
  const [resetSignal, setResetSignal] = React.useState(0);

  React.useEffect(() => {
    return () => {
      document.body.style.cursor = "auto";
    };
  }, []);

  const selectedNode = React.useMemo(
    () =>
      visualization?.factories.find((f) => f.factory_id === selectedFactoryId) ?? null,
    [visualization, selectedFactoryId],
  );

  const visibleFlows = React.useMemo(
    () =>
      (visualization?.flows ?? []).filter(
        (f) => showRejectedHeat || f.flow_type !== "rejected",
      ),
    [visualization, showRejectedHeat],
  );

  const selectedFlows = React.useMemo(() => {
    if (!selectedFactoryId) return [];
    return visibleFlows.filter(
      (f) =>
        f.source_factory_id === selectedFactoryId ||
        f.destination_factory_id === selectedFactoryId,
    );
  }, [visibleFlows, selectedFactoryId]);

  const handleSelectNode = (factoryId: string) => {
    if (!onSelectFactory) return;
    onSelectFactory(selectedFactoryId === factoryId ? "" : factoryId);
  };

  const handleResetCamera = () => {
    setPreset("isometric");
    setResetSignal((n) => n + 1);
  };

  return (
    <div className="relative h-[480px] w-full overflow-hidden rounded-lg border border-slate-800/90 bg-[#070c14] sm:h-[540px]">
      {/* Top-Left Camera & Legend HUD */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-start justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-md border border-slate-800/90 bg-slate-950/85 p-1 backdrop-blur-md">
          {(
            [
              { id: "isometric", label: "3D Orbit", icon: Compass },
              { id: "plan", label: "Site Plan", icon: Layers },
              { id: "core", label: "Storage & ORC", icon: Crosshair },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = preset === item.id && !selectedNode;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (selectedFactoryId && onSelectFactory) onSelectFactory("");
                  setPreset(item.id);
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-mono-tech text-[11px] font-medium transition-colors",
                  active
                    ? "bg-teal-500/20 text-cyan-300 ring-1 ring-inset ring-teal-400/35"
                    : "text-slate-400 hover:bg-slate-800/80 hover:text-slate-100",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={handleResetCamera}
            aria-label="Reset camera view"
            className="inline-flex items-center gap-1 rounded px-2 py-1 font-mono-tech text-[11px] text-slate-400 transition-colors hover:bg-slate-800/80 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        {/* Thermal Flow Color Key */}
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-slate-800/90 bg-slate-950/85 px-3 py-1.5 font-mono-tech text-[10.5px] text-slate-300 backdrop-blur-md">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            High-Temp (&ge;300°C)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-teal-400" />
            Recovered / Transfer
          </span>
          {showRejectedHeat && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-orange-500" />
              Rejected Heat
            </span>
          )}
        </div>
      </div>

      {/* Main 3D WebGL Canvas or Graceful 2D Schematic Fallback */}
      {isLoading ? (
        <div className="flex h-full items-center justify-center font-mono-tech text-xs text-teal-300">
          Initializing 3D Industrial Park Command Scene...
        </div>
      ) : !webGLSupported ? (
        <SchematicFallback
          visualization={visualization}
          selectedFactoryId={selectedFactoryId ?? null}
          onSelectFactory={handleSelectNode}
          showRejectedHeat={showRejectedHeat}
        />
      ) : (
        <Canvas
          shadows
          dpr={[1, 1.75]}
          camera={{ position: CAMERA_PRESETS.isometric.pos, fov: 42, near: 0.2, far: 120 }}
          onPointerMissed={() => {
            if (selectedFactoryId && onSelectFactory) onSelectFactory("");
          }}
        >
          <color attach="background" args={["#070c14"]} />
          <fog attach="fog" args={["#070c14", 26, 62]} />

          <ambientLight intensity={0.62} color="#cbd5e1" />
          <directionalLight
            position={[14, 22, 12]}
            intensity={1.35}
            color="#f8fafc"
            castShadow
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
          />
          <directionalLight position={[-14, 10, -12]} intensity={0.45} color="#38bdf8" />
          <pointLight position={[0, 4, 0]} intensity={0.65} distance={16} color="#14b8a6" />

          {/* Engineered CAD Ground Plane & Blueprint Grid */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
            <planeGeometry args={[80, 80]} />
            <meshStandardMaterial color="#09101c" roughness={0.95} metalness={0.1} />
          </mesh>
          <Grid
            position={[0, 0.01, 0]}
            args={[56, 56]}
            cellSize={1.2}
            cellThickness={0.5}
            cellColor="#17253b"
            sectionSize={4.8}
            sectionThickness={0.9}
            sectionColor="#1e3a5f"
            fadeDistance={44}
            fadeStrength={1.2}
          />

          <CameraController
            preset={preset}
            focusCoords={selectedNode?.coordinates ?? null}
            resetSignal={resetSignal}
            reducedMotion={reducedMotion}
          />

          {visualization && (
            <>
              {/* Factory Compounds */}
              {visualization.factories.map((node) => (
                <FactoryCompound
                  key={node.factory_id}
                  node={node}
                  isSelected={selectedFactoryId === node.factory_id}
                  isHovered={hoveredFactoryId === node.factory_id}
                  onHover={setHoveredFactoryId}
                  onSelect={handleSelectNode}
                />
              ))}

              {/* Central Thermal Bank Storage */}
              <ThermalStorageComplex
                coordinates={visualization.storage_coordinates}
                fillPct={visualization.storage_fill_pct}
                energyKwh={visualization.storage_energy_kwh}
              />

              {/* Central ORC Turbine & Cooling Bay */}
              <ORCPowerComplex
                coordinates={visualization.orc_coordinates}
                status={visualization.orc_operating_status}
                electricalKw={visualization.orc_electrical_output_kw}
                showRejectedHeat={showRejectedHeat}
                reducedMotion={reducedMotion}
              />

              {/* Animated Elevated Thermal Pipelines */}
              {visibleFlows.map((flow) => {
                const highlighted =
                  !selectedFactoryId ||
                  flow.source_factory_id === selectedFactoryId ||
                  flow.destination_factory_id === selectedFactoryId;
                return (
                  <ThermalFlowPipeline
                    key={flow.flow_id}
                    flow={flow}
                    isHighlighted={highlighted}
                    reducedMotion={reducedMotion}
                  />
                );
              })}
            </>
          )}
        </Canvas>
      )}

      {/* Standby Overlay when visualization === null (e.g. Real API Mode before simulation run) */}
      {!visualization && !isLoading && webGLSupported && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6">
          <div className="pointer-events-auto max-w-md rounded-lg border border-slate-700/80 bg-slate-950/90 p-5 text-center backdrop-blur-md">
            <Badge tone="dark" className="mb-2 font-mono-tech">
              Standby Park Grid · No Fabricated Flows
            </Badge>
            <p className="font-display text-base font-semibold text-white">
              Awaiting Simulation Visualization Stream
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Execute a thermodynamic simulation to stream validated 3D factory thermal outputs, pipeline losses, storage SoC, and ORC generation.
            </p>
            <Link
              to="/simulation"
              className="mt-3.5 inline-flex items-center gap-1.5 rounded-md bg-teal-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-teal-400"
            >
              Open Simulation Workstation
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* Selected Factory Inspector Drawer */}
      {selectedNode && (
        <div className="absolute bottom-3 right-3 z-20 w-[calc(100%-1.5rem)] max-w-sm rounded-lg border border-cyan-500/35 bg-slate-950/92 p-4 text-slate-100 shadow-2xl backdrop-blur-md">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono-tech text-[10px] uppercase tracking-wider text-cyan-400">
                {humanize(selectedNode.factory_type)} · {getNodeRoleAccent(selectedNode).roleLabel}
              </p>
              <h4 className="font-display text-sm font-semibold text-white">
                {selectedNode.name}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => onSelectFactory?.("")}
              aria-label="Deselect factory"
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 font-mono-tech text-xs">
            <div className="rounded border border-slate-800 bg-slate-900/90 p-2">
              <span className="flex items-center gap-1 text-[10px] text-slate-400">
                <Flame className="h-3 w-3 text-amber-400" />
                Recoverable Out
              </span>
              <span className="mt-0.5 block font-semibold text-amber-300">
                {fmtPower(selectedNode.waste_heat_kw)}
              </span>
            </div>
            <div className="rounded border border-slate-800 bg-slate-900/90 p-2">
              <span className="flex items-center gap-1 text-[10px] text-slate-400">
                <Thermometer className="h-3 w-3 text-cyan-400" />
                Process Demand
              </span>
              <span className="mt-0.5 block font-semibold text-cyan-300">
                {fmtPower(selectedNode.demand_kw)}
              </span>
            </div>
          </div>

          {selectedFlows.length > 0 && (
            <div className="mt-2.5 space-y-1 border-t border-slate-800 pt-2">
              <p className="font-mono-tech text-[10px] uppercase tracking-wider text-slate-400">
                Connected Thermal Streams ({selectedFlows.length})
              </p>
              {selectedFlows.slice(0, 3).map((fl) => (
                <div
                  key={fl.flow_id}
                  className="flex items-center justify-between font-mono-tech text-[11px] text-slate-300"
                >
                  <span className="truncate">{humanize(fl.flow_type)}</span>
                  <span className="text-teal-300">
                    {fmtPower(fl.heat_flow_power_kw)} · {fmtTemp(fl.temperature_c)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="mt-3 flex items-center justify-between border-t border-slate-800 pt-2.5 text-xs">
            <span className="font-mono-tech text-[10.5px] text-slate-400">
              Site ({selectedNode.coordinates.x_m}, {selectedNode.coordinates.z_m}) m
            </span>
            <Link
              to={`/factories/${selectedNode.factory_id}`}
              className="inline-flex items-center gap-1 font-medium text-cyan-300 hover:text-cyan-200 hover:underline"
            >
              Facility File
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* Bottom-Left Provenance & Hint Strip */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 hidden items-center gap-2 rounded-md border border-slate-800/80 bg-slate-950/80 px-2.5 py-1 font-mono-tech text-[10px] text-slate-400 backdrop-blur-md sm:flex">
        <Zap className="h-3 w-3 text-teal-400" />
        <span>
          {isMockMode ? "Simulated VisualizationData (Mock)" : "Simulation Engine Stream"} · Drag to orbit · Scroll to zoom · Click facility to inspect
        </span>
      </div>
    </div>
  );
}

export default CommandParkViewport;
