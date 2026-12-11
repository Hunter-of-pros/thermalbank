# ThermalBank File Ownership & Conflict Prevention

## 1. Strict Folder Ownership Matrix

| Path | Primary Owner | Other Members' Access |
| :--- | :--- | :--- |
| `frontend/src/components/`, `pages/`, `layouts/`, `hooks/`, `services/`, `types/` | **Member 1** | Read-only |
| `frontend/src/digital-twin/` | **Member 4** | Read-only (Member 1 mounts `IndustrialParkScene` via props) |
| `backend/` | **Member 2** | Read-only |
| `ai-engine/` | **Member 3** | Read-only (Member 2 imports public entrypoints) |
| `simulation-engine/` | **Member 4** | Read-only (Member 2 imports `run_simulation` and component APIs) |
| `shared/contracts/`, `shared/types/`, `shared/sample-data/`, `shared/scripts/` | **Architect / Joint Approval** | PR review required from all affected members |
| `docs/`, `.env.example`, `docker-compose.yml`, `README.md` | **Architect / Member 2 (infra)** | PR review required |

## 2. Ten Non-Negotiable Ownership Rules

1. Every member works exclusively inside their assigned module and dedicated folders.
2. Nobody may directly edit another member's core implementation files.
3. Shared contracts (`shared/contracts/*`, `shared/types/frontend-types.ts`) are centrally maintained.
4. Any proposed API or data-model change MUST be documented in a PR and approved by all affected members before merging.
5. Shared files MUST NOT be modified casually during parallel feature development.
6. Each member maintains their module's own `README.md` and testing suite (`backend/tests/`, `ai-engine/tests/`, `simulation-engine/tests/`, `frontend/src/` tests).
7. Common utilities have a single assigned owner:
   - API HTTP client & UI helpers -> Member 1 (`frontend/src/services/`)
   - DB session & API validation -> Member 2 (`backend/app/database/`, `backend/app/schemas/`)
   - Thermodynamic & geometry helpers -> Member 4 (`simulation-engine/thermalbank_engine/`)
   - Contract generator/validator scripts -> Shared Governance (`shared/scripts/`)
8. Never implement duplicate calculations across modules (e.g., pipe losses belong only in `simulation-engine/thermalbank_engine/transfer.py`).
9. Never create multiple competing versions of the same API response or DTO.
10. All cross-module integration occurs strictly through the documented contracts in `shared/contracts/`.

## 3. Centrally Governed Shared Files (Change-Control Required)

Modifying any file below requires explicit coordination and running `python3 shared/scripts/validate_contracts.py`:

- [`shared/contracts/openapi.yaml`](file:///Users/apple/Desktop/thermalbank/shared/contracts/openapi.yaml)
- [`shared/contracts/data-models.md`](file:///Users/apple/Desktop/thermalbank/shared/contracts/data-models.md)
- [`shared/contracts/simulation-contract.md`](file:///Users/apple/Desktop/thermalbank/shared/contracts/simulation-contract.md)
- [`shared/contracts/ai-contract.md`](file:///Users/apple/Desktop/thermalbank/shared/contracts/ai-contract.md)
- [`shared/contracts/visualization-contract.md`](file:///Users/apple/Desktop/thermalbank/shared/contracts/visualization-contract.md)
- [`shared/types/frontend-types.ts`](file:///Users/apple/Desktop/thermalbank/shared/types/frontend-types.ts) (auto-generated from `openapi.yaml`)
- [`backend/app/schemas/domain.py`](file:///Users/apple/Desktop/thermalbank/backend/app/schemas/domain.py) (must mirror `openapi.yaml` 1:1)
- [`simulation-engine/thermalbank_engine/contracts.py`](file:///Users/apple/Desktop/thermalbank/simulation-engine/thermalbank_engine/contracts.py)
- [`ai-engine/contracts.py`](file:///Users/apple/Desktop/thermalbank/ai-engine/contracts.py)
- [`frontend/package.json`](file:///Users/apple/Desktop/thermalbank/frontend/package.json), [`frontend/tsconfig.json`](file:///Users/apple/Desktop/thermalbank/frontend/tsconfig.json), [`docker-compose.yml`](file:///Users/apple/Desktop/thermalbank/docker-compose.yml), [`.env.example`](file:///Users/apple/Desktop/thermalbank/.env.example)
