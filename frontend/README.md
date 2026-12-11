# Frontend Module (Member 1)

**Owner**: Member 1 — Frontend Development
**Owned Paths**: `frontend/src/` (**excluding** `frontend/src/digital-twin/`, which belongs to Member 4).

## Responsibilities
- Dashboard, layout, and navigation (`layouts/`, `pages/`, `components/`).
- Factory management, heat source/demand CRUD, and simulation controls.
- Recharts visualizations consuming `SimulationResult` and `ForecastResult`.
- API communication via `src/services/apiClient.ts`.

## Strict Rules
1. Import all domain types from `@/types` (which re-exports `shared/types/frontend-types.ts`). Never duplicate DTOs.
2. Mount Member 4's `<IndustrialParkScene />` by passing `DigitalTwinCanvasProps` from `src/digital-twin/scenes/IndustrialParkScene.tsx` — do not edit files inside `src/digital-twin/`.
3. Never compute thermodynamic physics or energy balances on the frontend.

## Setup & Testing
```bash
cd frontend
npm install
npm run check-types   # Verifies shared/types/frontend-types.ts matches openapi.yaml
npm run typecheck
npm run test
```
