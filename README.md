# ThermalBank

**An AI-assisted industrial waste-heat intelligence, thermodynamic simulation, and 3D digital twin platform for cross-facility heat recovery, thermal energy storage, and power conversion.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-000000?logo=vercel)](https://thermalbank-kappa.vercel.app)
[![API Docs](https://img.shields.io/badge/API-OpenAPI_3.0_%2F_FastAPI-009688?logo=fastapi)](https://thermalbank-kappa.vercel.app/api/v1/docs)
[![Database](https://img.shields.io/badge/Database-Neon_PostgreSQL_%7C_SQLite-4169E1?logo=postgresql&logoColor=white)](docs/DATABASE_SETUP.md)
[![Simulation](https://img.shields.io/badge/Physics_Engine-NumPy_Energy_Balanced-013243?logo=numpy)](simulation-engine/README.md)
[![3D Twin](https://img.shields.io/badge/3D_Digital_Twin-React_Three_Fiber-111827?logo=threedotjs)](frontend/src/digital-twin/README.md)

Industrial plants in energy-intensive sectors such as cement and steel exhaust large quantities of medium- and high-temperature thermal energy, while nearby facilities in textiles and food processing burn fuel to meet lower-temperature process heat demands. ThermalBank models these facilities as a coupled industrial ecosystem: it tracks recoverable exhaust heat, routes compatible thermal energy across internal processes and neighboring plants with pipeline losses, buffers surplus energy in a molten-salt Thermal Energy Storage (TES) tank, converts excess high-grade heat to electricity in an Organic Rankine Cycle (ORC) unit, verifies strict energy conservation (`kWh` in = `kWh` accounted for), and visualizes live flows inside an interactive 3D digital twin.

---

## Table of Contents

- [Live Demo](#live-demo)
- [Key Features](#key-features)
- [How It Works](#how-it-works)
- [Technology Stack](#technology-stack)
- [Architecture and Project Structure](#architecture-and-project-structure)
- [Getting Started (Local Development)](#getting-started-local-development)
- [Environment Variables](#environment-variables)
- [API Documentation](#api-documentation)
- [Simulation and Energy Accounting](#simulation-and-energy-accounting)
- [Testing](#testing)
- [Deployment](#deployment)
- [Demo Data and Limitations](#demo-data-and-limitations)
- [Contributing](#contributing)
- [Future Improvements](#future-improvements)
- [License](#license)

---

## Live Demo

- **Web Application:** [https://thermalbank-kappa.vercel.app](https://thermalbank-kappa.vercel.app)
- **Interactive API Docs (Swagger UI):** [https://thermalbank-kappa.vercel.app/api/v1/docs](https://thermalbank-kappa.vercel.app/api/v1/docs)
- **Backend Health Endpoint:** [https://thermalbank-kappa.vercel.app/api/v1/health](https://thermalbank-kappa.vercel.app/api/v1/health)

> **Public Demo Notes:**
> - The live site runs end-to-end against Neon PostgreSQL and executes real backend physics calculations, energy-balance checks, AI matching/optimization endpoints, and simulation persistence.
> - Default factory profiles in the public instance are **seeded engineering demo data** (labeled `(Simulated)`), not live SCADA telemetry feeds.
> - Persistent CRUD writes on factories, heat sources, heat demands, storage config, and ORC config are controlled by `DEMO_PROTECT_MUTATIONS` (enabled when `false` in editable mode; locked with HTTP `403 DEMO_MUTATION_DISABLED` when `true` in protected public-demo mode). Simulations, comparisons, AI endpoints, and the 3D digital twin remain open in both modes.

---

## Key Features

### Implemented End-to-End
- **Waste Heat Recovery Modeling:** Computes gross waste-heat generation, recoverable heat, recovery losses, and unrecovered exhaust while accounting for operating hours/days per week and ambient temperature conditions ([`simulation-engine/thermalbank_engine/recovery.py`](simulation-engine/thermalbank_engine/recovery.py)).
- **Internal Heat Reuse & Inter-Facility Transfer:** Matches heat sources to factory demands using temperature-pinch compatibility (`min_temp_approach_c`) and distance-based piping thermal losses ([`simulation-engine/thermalbank_engine/transfer.py`](simulation-engine/thermalbank_engine/transfer.py)).
- **Thermal Energy Storage (TES):** Simulates molten-salt storage charging, discharging, charge/discharge power limits, capacity constraints, standby thermal decay, and minimum source-to-storage temperature approach ([`simulation-engine/thermalbank_engine/storage.py`](simulation-engine/thermalbank_engine/storage.py)).
- **Organic Rankine Cycle (ORC) Conversion:** Evaluates thermodynamic feasibility in Kelvin above ambient/minimum input temperature, electrical conversion efficiency, parasitic load deductions, net electricity generation, and condenser heat rejection ([`simulation-engine/thermalbank_engine/orc.py`](simulation-engine/thermalbank_engine/orc.py)).
- **Strict Energy Conservation Accounting:** Rejects double-counting and verifies six physical energy-balance equations per simulation run within `CONSERVATION_TOLERANCE_KWH = 1e-3` kWh ([`simulation-engine/thermalbank_engine/energy_balance.py`](simulation-engine/thermalbank_engine/energy_balance.py)).
- **AI Matching, Heuristic Allocation & Advisories:** Computes compatible producer-consumer matches, ranked greedy allocations for `cost_minimization`, `co2_minimization`, or `exergy_efficiency`, schedule/capacity demand forecasts, and engineering recommendations ([`ai-engine/`](ai-engine/README.md)).
- **Interactive 3D Industrial Digital Twin:** Renders all factories, heat exchangers, insulated pipelines, thermal storage tank fill level, and ORC rotor state using Three.js / React Three Fiber driven directly by `SimulationResult.visualization_data`, including interactive object inspection and **Fullscreen Presentation Mode** with embedded run controls ([`frontend/src/digital-twin/`](frontend/src/digital-twin/README.md)).
- **Scenario Analytics & Comparison:** Persists simulation runs and compares baseline vs. optimized cost savings, CO2 reductions, electricity revenue, and energy breakdowns via Recharts dashboards.

### Current Scope Boundaries
- The optimizer uses deterministic temperature/pinch-aware heuristics rather than a commercial MILP solver.
- Demand forecasting defaults to a schedule-and-capacity baseline model (`schedule_capacity_baseline_v1`) when no historical SCADA time-series readings are provided.
- See [Demo Data and Limitations](#demo-data-and-limitations) for full technical details.

---

## How It Works

ThermalBank keeps domain persistence, physics calculations, AI optimization heuristics, and 3D rendering cleanly decoupled behind strict contracts:

```mermaid
flowchart LR
    DB["Database (Neon PostgreSQL / Local SQLite)"] -->|"SQLAlchemy Models"| API["FastAPI Backend (/api/v1)"]
    API -->|"Matching / Allocation"| AI["AI Engine (Heuristic Matcher & Forecaster)"]
    AI -->|"Candidate Allocations"| SIM["Simulation Engine (NumPy Physics & Conservation)"]
    API -->|"Factory, Storage & ORC Inputs"| SIM
    SIM -->|"SimulationResult + visualization_data"| API
    API -->|"Persisted Run & JSON Payload"| DB
    API -->|"REST JSON"| UI["React Dashboard & Recharts"]
    API -->|"visualization_data"| TWIN["3D Digital Twin (Three.js / R3F)"]
```

### Calculation & Allocation Pipeline
1. **Input Assembly:** [`backend/app/services/simulation_service.py`](backend/app/services/simulation_service.py) loads active factories, heat sources, heat demands, storage configuration, and ORC configuration from the database and translates them into typed simulation dataclasses.
2. **Optional AI Pre-Allocation:** When `optimization_mode` is `cost_minimization`, `co2_minimization`, or `exergy_efficiency` (without manual `ai_allocations`), the backend calls [`ai-engine/optimization/optimizer.py`](ai-engine/optimization/optimizer.py) to propose feasible source-demand/storage/ORC dispatch priorities. All proposals are re-validated by the physics engine rather than trusted blindly.
3. **Time-Stepped Energy Conservation:** [`simulation-engine/thermalbank_engine/simulation.py`](simulation-engine/thermalbank_engine/simulation.py) steps across `duration_hours` in `timestep_hours` increments (converting `kW` power to `kWh` energy per step) while enforcing sequential non-double-counted allocation:
   - Unrecovered exhaust is separated from recoverable thermal energy.
   - Recoverable heat is partitioned exclusively across internal reuse, inter-facility transfer (accounting for pipeline loss), TES charging (only if source temperature meets storage operating temperature + `min_temp_approach_c`), ORC thermal input, and explicitly tracked rejected heat.
4. **3D Digital Twin Binding:** `SimulationResult.visualization_data` supplies pipe active flags, thermal flow `kW`, flow direction colors, TES `fill_pct`, and ORC `operating_status` directly to the React Three Fiber scene—no hardcoded simulation physics exist inside the 3D frontend components.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend & 3D** | React 18, TypeScript 5, Vite 5, Tailwind CSS, Radix UI (`@radix-ui/*`), Recharts 2, Three.js (`three`), React Three Fiber (`@react-three/fiber`), Drei (`@react-three/drei`), Lucide Icons |
| **Backend API** | Python (`python3`), FastAPI, Pydantic v2, pydantic-settings, SQLAlchemy 2, Alembic 1, Uvicorn, PyYAML |
| **Simulation & AI** | NumPy, Python dataclasses & typed contracts |
| **Database** | Neon PostgreSQL (`psycopg[binary]` 3.x) for cloud/production; SQLite for offline local development |
| **Deployment & Contracts** | Single-project Vercel multi-service (`vercel.json` static Vite frontend + Python ASGI `api/index.py`), OpenAPI 3.0 contract validator |
| **Testing** | Pytest, `httpx`, Python `unittest`, Vitest 2, React Testing Library, JSDOM |

---

## Architecture and Project Structure

Module boundaries and contract rules are governed by [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and [`docs/FILE_OWNERSHIP.md`](docs/FILE_OWNERSHIP.md).

```text
thermalbank/
├── api/
│   └── index.py                      # Vercel Python serverless ASGI entrypoint wrapping backend app
├── backend/
│   ├── alembic/                      # Alembic environment & initial schema migration (0001_initial_schema.py)
│   ├── app/
│   │   ├── api/routes.py             # FastAPI /api/v1 endpoints
│   │   ├── database/                 # SQLAlchemy engine/session (Neon pooler + SQLite) & demo seed script
│   │   ├── models/domain.py          # 6 ORM tables (factories, heat_sources, heat_demands, storage_configs, orc_configs, simulation_runs)
│   │   ├── schemas/domain.py         # Pydantic request/response schemas aligned with OpenAPI
│   │   ├── services/                 # Database-to-engine adapters & simulation/AI orchestration
│   │   └── main.py                   # App lifecycle, CORS, demo mutation lock, compute rate limiter, /api/v1/health
│   ├── tests/                        # Backend API, schema contract, Alembic/Postgres & production config tests
│   └── requirements.txt
├── simulation-engine/
│   ├── thermalbank_engine/           # recovery, transfer, storage, orc, rejected_heat, energy_balance, simulation
│   ├── tests/                        # 32 thermodynamic, edge-case & integration tests
│   └── requirements.txt
├── ai-engine/
│   ├── matching/                     # Compatibility & thermodynamic heat matching
│   ├── optimization/                 # Cost / CO2 / exergy heuristic allocation planner
│   ├── forecasting/                  # Schedule-capacity & historical trend demand forecaster
│   ├── recommendations/              # Actionable heat-recovery advisor
│   └── tests/                        # AI contract & forecaster tests
├── frontend/
│   ├── src/
│   │   ├── digital-twin/             # R3F industrial park scene, factories, pipes, TES tank, ORC unit & fullscreen animations
│   │   ├── pages/                    # Overview, Factories, Heat Sources/Demands, Allocation, Simulation, Storage, ORC, AI Insights, Analytics, Settings
│   │   ├── components/               # Charts, forms, layout, motion & DigitalTwinPanel
│   │   ├── services/                 # Typed API client & environment-validated config
│   │   └── lib/env.ts                # Vite env normalization & production safety guard
│   ├── package.json
│   └── vite.config.ts
├── shared/
│   ├── contracts/                    # openapi.yaml + markdown simulation, AI, visualization & data-model specs
│   ├── types/frontend-types.ts       # Generated TypeScript interfaces mirroring OpenAPI
│   ├── sample-data/industrial-park.json
│   └── scripts/validate_contracts.py # Cross-module OpenAPI/Python/TS parity validator
├── docs/                             # Architecture, API, DB setup, Deployment & Judges Runbook guides
├── vercel.json                       # Single-project Vercel multi-service configuration
├── requirements.txt                  # Root runtime dependencies for Vercel Python serverless build
└── .env.example                      # Documented environment template
```

---

## Getting Started (Local Development)

Local development runs natively on macOS/Linux/Windows using Python, Node.js, and SQLite—**no Docker installation is required**.

### Prerequisites
- **Python 3.12+** (tested locally with Python 3.14 virtualenv as well)
- **Node.js 22.x** (`engines.node` in [`frontend/package.json`](frontend/package.json)) and `npm`

### 1. Clone the Repository
```bash
git clone https://github.com/Hunter-of-pros/thermalbank.git
cd thermalbank
cp .env.example .env
```

### 2. Backend Setup (SQLite — Fast Start)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt -r ../simulation-engine/requirements.txt -r ../ai-engine/requirements.txt
```

Apply Alembic migrations to a fresh SQLite database and optionally seed the 4 simulated industrial plants:
```bash
DATABASE_URL=sqlite:///./thermalbank.db .venv/bin/alembic upgrade head
DATABASE_URL=sqlite:///./thermalbank.db PYTHONPATH=. .venv/bin/python -m app.database.seed
```
> Note: If upgrading an older local `backend/thermalbank.db` created before Alembic was added, stamp it instead of deleting it (`DATABASE_URL=sqlite:///./thermalbank.db .venv/bin/alembic stamp 0001_initial_schema`). See [`docs/DATABASE_SETUP.md`](docs/DATABASE_SETUP.md).

Start the FastAPI server from `backend/`:
```bash
DATABASE_URL=sqlite:///./thermalbank.db ENVIRONMENT=development AUTO_INIT_DB=true AUTO_SEED_DEMO_DATA=true \
  PYTHONPATH=.:../simulation-engine:../ai-engine \
  .venv/bin/uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Verify the backend health endpoint:
```bash
curl http://127.0.0.1:8000/api/v1/health
```

### 3. Frontend Setup
In a second terminal:
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Open **`http://localhost:5173`** in your browser (`frontend/.env.example` points `VITE_API_BASE_URL` to `http://localhost:8000/api/v1` by default for local dev).

### 4. Using Neon PostgreSQL Locally (Without Docker)
To test directly against a Neon PostgreSQL database instead of SQLite:
1. Run migrations using your **Direct** Neon URL (hostname without `-pooler`) before starting the server:
   ```bash
   cd backend
   DATABASE_URL="postgresql://<user>:<password>@<direct-host>.aws.neon.tech/<dbname>?sslmode=require" \
     .venv/bin/alembic upgrade head
   ```
2. Start the backend with `ENVIRONMENT=production` (or `AUTO_INIT_DB=false AUTO_SEED_DEMO_DATA=false`) and your **Pooled** Neon URL (`-pooler`). ThermalBank automatically trims whitespace, normalizes `postgresql://` to `postgresql+psycopg://`, and sets `prepare_threshold=None` for PgBouncer compatibility on `-pooler` hosts. Never commit real credentials or `.env*` files.

---

## Environment Variables

Templates are provided in [`.env.example`](.env.example) and [`frontend/.env.example`](frontend/.env.example). **Never commit `.env`, `.env.local`, database passwords, or `DEMO_ADMIN_KEY` values.**

### Backend Variables
| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `DATABASE_URL` | Prod: Yes | `sqlite:///./thermalbank.db` | SQLite path locally or Neon PostgreSQL URI (`Direct` for Alembic, `-pooler` for serverless runtime) |
| `POSTGRES_SCHEMA` | No | `public` | Target PostgreSQL schema identifier (keep `public` on Neon PgBouncer `-pooler` endpoints) |
| `ENVIRONMENT` | No | `development` | `development` / `production` (controls safe defaults for `AUTO_INIT_DB` and `AUTO_SEED_DEMO_DATA`) |
| `AUTO_INIT_DB` | No | `true` in dev / `false` in prod | When `false`, disables startup `create_all()` so Alembic manages schema exclusively |
| `AUTO_SEED_DEMO_DATA` | No | `true` in dev / `false` in prod | Controls automatic demo seeding on empty tables |
| `CORS_ORIGINS` | Prod: Yes | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed origins (wildcard `*` automatically disables `allow_credentials`) |
| `DEMO_PROTECT_MUTATIONS` | No | `false` | When `true`, blocks persistent `POST`/`PUT`/`DELETE` config changes (`403`) unless `X-Demo-Admin-Key` matches |
| `DEMO_ADMIN_KEY` | Optional | Empty | Secret admin override header checked via `hmac.compare_digest` when `DEMO_PROTECT_MUTATIONS=true` |
| `RATE_LIMIT_PER_MINUTE` | No | `60` | Per-IP sliding-window limit for compute-heavy POST simulation/optimization endpoints (`0` disables) |
| `TRUSTED_PROXY_HOPS` | No | `1` | Proxy hops inspected from the right side of `X-Forwarded-For` when extracting client IP |
| `LOG_LEVEL` | No | `INFO` | Python logging level (`INFO`, `WARNING`, `DEBUG`) |
| `BACKEND_HOST` / `BACKEND_PORT` / `PORT` | No | `0.0.0.0` / `8000` | Server bind host and port when launching [`backend/app/main.py`](backend/app/main.py) directly |
| `SIMULATION_CONSERVATION_TOLERANCE_KWH` | No | `0.001` | Template/runtime reference for energy conservation check |
| `AI_SOLVER_TIMEOUT_SECONDS` | No | `15` | Template/runtime solver timeout setting |

### Frontend Variables (`Vite`)
| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | Prod: Yes | `http://localhost:8000/api/v1` (dev only) | Backend base URL (`https://...` or `/api/v1`; normalized to end in `/api/v1`) |
| `REQUIRE_VITE_API_BASE_URL` | Recommended in Prod | Unset | When `"true"`, aborts `vite build` if `VITE_API_BASE_URL` is blank/missing ([`frontend/vite.config.ts`](frontend/vite.config.ts)) |
| `VITE_USE_MOCK` | No | `false` | Optional offline mock fallback in local dev (`import.meta.env.PROD` forces this `false`) |

---

## API Documentation

- **Base URL:** `/api/v1` (Live: `https://thermalbank-kappa.vercel.app/api/v1`)
- **OpenAPI / Swagger UI:** `/api/v1/docs` (`openapi_url`: `/api/v1/openapi.json`)
- **Single Source of Truth:** [`shared/contracts/openapi.yaml`](shared/contracts/openapi.yaml) (**27 routes**, **59 schemas**) & [`docs/API_DOCUMENTATION.md`](docs/API_DOCUMENTATION.md)

### Core Endpoints Overview

| Domain | Endpoints |
| --- | --- |
| **System & Docs** | `GET /api/v1/health`, `GET /api/v1/docs`, `GET /api/v1/openapi.json` |
| **Factories** | `GET/POST /api/v1/factories`, `GET/PUT/DELETE /api/v1/factories/{factory_id}` |
| **Heat Sources** | `GET/POST /api/v1/factories/{factory_id}/heat-sources`, `PUT/DELETE /api/v1/heat-sources/{source_id}` |
| **Heat Demands** | `GET/POST /api/v1/factories/{factory_id}/heat-demands`, `PUT/DELETE /api/v1/heat-demands/{demand_id}` |
| **Simulations** | `POST /api/v1/simulation/run`, `GET /api/v1/simulation/{simulation_id}`, `POST /api/v1/simulation/compare` |
| **Storage (TES)** | `GET /api/v1/storage`, `PUT /api/v1/storage/config`, `POST /api/v1/storage/simulate` |
| **ORC Power Unit** | `GET /api/v1/orc/config`, `PUT /api/v1/orc/config`, `POST /api/v1/orc/simulate` |
| **AI & Advisories** | `POST /api/v1/ai/match-heat`, `POST /api/v1/ai/optimize-allocation`, `POST /api/v1/ai/forecast`, `GET /api/v1/recommendations` |

### Example `curl` Requests

Check health and database connectivity:
```bash
curl -s https://thermalbank-kappa.vercel.app/api/v1/health
```

Run a 24-hour cost-minimizing ecosystem simulation:
```bash
curl -s -X POST https://thermalbank-kappa.vercel.app/api/v1/simulation/run \
  -H "Content-Type: application/json" \
  -d '{
    "scenario_name": "README Verification Run",
    "settings": {
      "duration_hours": 24,
      "timestep_hours": 1.0,
      "ambient_temp_c": 25.0,
      "internal_reuse_priority_pct": 100.0,
      "pipe_loss_per_100m_pct": 1.5,
      "min_temp_approach_c": 15.0,
      "electricity_price_usd_per_kwh": 0.12,
      "fuel_price_usd_per_kwh_thermal": 0.045,
      "co2_emission_factor_kg_per_kwh_thermal": 0.2,
      "co2_emission_factor_kg_per_kwh_electric": 0.45,
      "optimization_mode": "cost_minimization"
    },
    "include_visualization": true
  }'
```

---

## Simulation and Energy Accounting

Every physical quantity strictly distinguishes instantaneous thermal **power (`kW`)** from integrated thermal/electrical **energy (`kWh = kW * operating_hours`)** across each simulation timestep:

1. **Heat Recovery (`recovery.py`):** Applies factory operating schedules (`operating_hours_per_day`, `operating_days_per_week`), availability factors, and stack minimum-approach limits to split gross waste heat into recoverable heat (`total_recoverable_heat_kwh`) and unrecovered exhaust (`total_unrecovered_heat_kwh`).
2. **Temperature Pinch & Pipeline Transfer (`transfer.py`):** Allows heat exchange only when `source_temp_c - min_temp_approach_c >= required_temp_c`. Distance-based insulation losses are deducted once along the pipeline (`sent = delivered + primary_transfer_loss`).
3. **Thermal Energy Storage (`storage.py` & `simulation.py`):** Respects `capacity_kwh`, `max_charge_kw`, `max_discharge_kw`, charging efficiency, standby hourly loss, and Second-Law source-to-storage approach temperature (`source_temp_c >= operating_temp_c + min_temp_approach_c`)—cold sources never charge high-temperature storage without a physical gradient.
4. **ORC Electricity Generation (`orc.py`):** Validates source temperature in Kelvin above ambient heat-rejection temperature and minimum ORC input temperature (`min_input_temp_c`) without artificial Carnot floor clamping, subtracts parasitic load to compute net electricity, and accounts explicitly for ORC condenser rejected heat.
5. **Energy Conservation Check (`energy_balance.py`):** Enforces zero double-counting with tolerance `CONSERVATION_TOLERANCE_KWH = 1e-3` across six conservation identities:
   - `waste = recoverable + unrecovered`
   - `recoverable = internal_reuse + primary_transfer_sent + storage_charged + orc_heat_input + direct_rejected`
   - `storage_discharged = storage_to_factory_delivered + discharge_pipe_losses`
   - `primary_transfer_sent = primary_transfer_delivered + primary_transfer_losses`
   - `storage_final - storage_initial = storage_charged - storage_discharged - storage_losses`
   - `orc_heat_input = orc_electricity_generated + orc_rejected_heat`

All numbers returned by the platform are physics-derived estimates from the configured facility parameters—not live metered plant instrumentation.

---

## Testing

All verification commands below were run locally against the repository (SQLite / in-memory test suites and contract checks). Live Neon PostgreSQL connectivity and schema migration were executed separately against Neon, while the automated pytest suites below use SQLite/mocked sessions for offline reproducibility.

| Suite | Command | Verified Result |
| --- | --- | --- |
| **Simulation Engine** | `python3 -m unittest discover -s simulation-engine/tests -p "test_*.py"` | `32` tests passed (`OK`) |
| **AI Engine** | `PYTHONPATH=ai-engine backend/.venv/bin/python -m pytest ai-engine/tests/ -q` | `3 passed` |
| **Backend API & DB/Config** | `cd backend && .venv/bin/python -m pytest tests/ -q` | `16 passed` |
| **Shared Contract Parity** | `python3 shared/scripts/validate_contracts.py` | Passed (`27` OpenAPI routes, `59` schemas, TS & Python parity) |
| **Frontend Typecheck & Tests** | `cd frontend && npm run typecheck && npm run test` | `tsc --noEmit` clean; `5` test files, `13` tests passed |

---

## Deployment

ThermalBank is deployed as a **single-project multi-service Vercel application** backed by **Neon PostgreSQL**:

- **Vercel Multi-Service Routing ([`vercel.json`](vercel.json)):**
  - **Frontend Service:** Builds `frontend/` with Vite (`npm run build` -> `frontend/dist`) and rewrites SPA client routes to `/index.html`.
  - **Backend Service:** Exposes [`api/index.py`](api/index.py) as a Python ASGI serverless function (`maxDuration: 60`), bundling `backend/app/**`, `simulation-engine/thermalbank_engine/**`, and `ai-engine/**` via `includeFiles` and installing [`requirements.txt`](requirements.txt). All `/api/:path*` traffic routes directly to FastAPI.
- **Neon PostgreSQL Split Connection Strategy ([`docs/DATABASE_SETUP.md`](docs/DATABASE_SETUP.md)):**
  - **Direct URL** (without `-pooler`): Run `alembic upgrade head` (and optional `python -m app.database.seed`) before releasing.
  - **Pooled URL** (hostname contains `-pooler`): Set as `DATABASE_URL` in Vercel Project Environment Variables. [`backend/app/database/session.py`](backend/app/database/session.py) detects `-pooler` hosts and sets `prepare_threshold=None` for Psycopg 3 PgBouncer compatibility.
- **Production Environment Settings:** Set `ENVIRONMENT=production`, `AUTO_INIT_DB=false`, `AUTO_SEED_DEMO_DATA=false`, `DEMO_PROTECT_MUTATIONS=false` (editable mode, or `true` for protected public-demo mode), `CORS_ORIGINS=https://thermalbank-kappa.vercel.app`, `VITE_API_BASE_URL=https://thermalbank-kappa.vercel.app`, `REQUIRE_VITE_API_BASE_URL=true`, and `VITE_USE_MOCK=false`.

Full step-by-step cloud instructions are documented in [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

---

## Demo Data and Limitations

- **Seeded Demo Plants ([`backend/app/database/seed.py`](backend/app/database/seed.py)):** Seeds four simulated industrial facilities (`Atlas Cement Works (Simulated)`, `Vanguard Steel Mill (Simulated)`, `LoomCraft Textiles (Simulated)`, `FreshPeak Foods (Simulated)`), two high-temperature sources (`340 °C` cement kiln exhaust and `420 °C` steel EAF off-gas), three process demands (`145 °C`, `110 °C`, `180 °C`), one `10,000 kWh` molten-salt storage tank (`320 °C`), and one `1,500 kW` R245fa ORC turbine (`16.5%` efficiency).
- **Heuristic AI Modules:**
  - [`ai-engine/optimization/optimizer.py`](ai-engine/optimization/optimizer.py) uses deterministic score-ranked greedy matching across `cost_minimization`, `co2_minimization`, and `exergy_efficiency` rather than a MILP solver.
  - [`ai-engine/forecasting/forecaster.py`](ai-engine/forecasting/forecaster.py) clearly tags predictions with `model_used: "schedule_capacity_baseline_v1"` when historical demand time-series data is not supplied.
  - [`ai-engine/recommendations/advisor.py`](ai-engine/recommendations/advisor.py) generates deterministic engineering recommendations directly from energy-balance telemetry and storage/ORC utilization thresholds.
- **Database Column Type Note:** `simulation_runs.duration_hours` is stored as `INTEGER` (`int(round(duration_hours))`) in the initial Alembic schema while full `float` precision is preserved inside the persisted `result_payload` JSON column.
- **In-Memory Rate Limiter:** Compute rate limiting in [`backend/app/main.py`](backend/app/main.py) operates per Python process/serverless instance rather than across a shared Redis store.

---

## Contributing

ThermalBank uses strict module boundaries and contract-first development so frontend, backend, simulation, AI, and 3D digital twin work stay conflict-free:

1. Create a feature branch from the active integration branch (never push directly to `main`).
2. Keep module changes inside your owned directories (see [`docs/FILE_OWNERSHIP.md`](docs/FILE_OWNERSHIP.md) and [`docs/DEVELOPMENT_WORKFLOW.md`](docs/DEVELOPMENT_WORKFLOW.md)).
3. If an API shape changes, update [`shared/contracts/openapi.yaml`](shared/contracts/openapi.yaml) first and regenerate/verify TypeScript interfaces via `cd frontend && npm run sync-types`.
4. Run all verification checks (Simulation Engine, AI Engine, Backend Pytest, Shared Contract Validator, Frontend Typecheck & Tests) before opening a pull request—see [`docs/INTEGRATION_GUIDE.md`](docs/INTEGRATION_GUIDE.md).

---

## Future Improvements

The following capabilities are **planned / out of current scope** and not yet implemented:
- **Live SCADA / IoT Telemetry Ingestion:** Streaming real plant meter data instead of static/simulated facility profiles.
- **True ML / Time-Series Forecasting & MILP Optimization:** Training data-driven demand forecasters on historical plant logs and integrating an exact solver (e.g., OR-Tools / SciPy MILP) for multi-period storage dispatch.
- **Transient Pipe & Stratified Tank Physics:** Replacing steady-step pipeline/tank approximations with dynamic thermal inertia and thermocline stratification models.
- **Distributed Rate Limiting & Auth:** Moving compute rate limits to Redis and adding full multi-tenant RBAC authentication.
- **Non-Destructive `duration_hours` Column Widening:** Adding a dedicated Alembic migration to widen `simulation_runs.duration_hours` from `INTEGER` to floating-point precision in SQL.

---

## License

No open-source license has been specified for this repository (no `LICENSE` file is currently present). All rights remain with the repository authors unless a license file is explicitly added.
