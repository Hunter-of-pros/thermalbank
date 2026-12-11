# 3D Digital Twin Module (Member 4)

**Owner**: Member 4 — 3D & Thermal Simulation Development
**Owned Path**: `frontend/src/digital-twin/`

## Responsibilities
- React Three Fiber / Three.js / Drei industrial park scene (`scenes/`).
- Factory, thermal bank storage, and ORC 3D equipment models (`components/`).
- Animated heat-flow particle pipelines (`animations/`).

## Strict Rules
1. Consume `VisualizationData` passed via `DigitalTwinCanvasProps` (`types/index.ts`).
2. Never invent, estimate, or hardcode heat power, storage fill %, or ORC status.
3. Do not modify Member 1's files outside `frontend/src/digital-twin/`.

## Testing
```bash
cd frontend
npm run typecheck
npm run test
```
