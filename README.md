# ThermalBank

**An industrial waste-heat intelligence, conservation-verified thermodynamic simulation, and 3D digital twin platform for cross-facility heat recovery, thermal energy storage, and power conversion.**

[![Live Platform](https://img.shields.io/badge/Live_Platform-Vercel-000000?logo=vercel)](https://thermalbank-kappa.vercel.app)
[![API Docs](https://img.shields.io/badge/API-OpenAPI_3.0_%2F_FastAPI-009688?logo=fastapi)](https://thermalbank-kappa.vercel.app/api/v1/docs)
[![Database](https://img.shields.io/badge/Database-Neon_PostgreSQL_%7C_SQLite-4169E1?logo=postgresql&logoColor=white)](docs/DATABASE_SETUP.md)
[![Physics Engine](https://img.shields.io/badge/Physics_Engine-NumPy_Energy_Balanced-013243?logo=numpy)](simulation-engine/README.md)
[![3D Twin](https://img.shields.io/badge/3D_Digital_Twin-React_Three_Fiber-111827?logo=threedotjs)](frontend/src/digital-twin/README.md)

Energy-intensive manufacturing facilities—such as cement kilns and electric-arc steel furnaces—exhaust substantial high-temperature thermal energy into the atmosphere, while nearby industrial plants in textiles, food processing, and light manufacturing consume fossil fuels to generate low- and medium-temperature process steam. ThermalBank models industrial parks as coupled thermal ecosystems: capturing recoverable exhaust heat, routing compatible thermal streams internally and across facility boundaries with distance-based pipeline losses, buffering temporal supply-demand imbalances in molten-salt Thermal Energy Storage (TES), converting high-grade surplus thermal power into electricity via an Organic Rankine Cycle (ORC), enforcing global first- and second-law energy conservation (`kWh` in = `kWh` accounted for), and rendering real-time telemetry inside an interactive 3D spatial digital twin.

---

## Table of Contents

- [Live Platform](#live-platform)
- [Core Capabilities & Industrial Applications](#core-capabilities--industrial-applications)
- [Data Sources, Processing & Provenance](#data-sources-processing--provenance)
- [How It Works: Physics & System Architecture](#how-it-works-physics--system-architecture)
- [Simulation & Energy Conservation Methodology](#simulation--energy-conservation-methodology)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Getting Started (Local Development)](#getting-started-local-development)
- [Environment Variables](#environment-variables)
- [API Documentation](#api-documentation)
- [Testing & Verification](#testing--verification)
- [Cloud Deployment (Vercel + Neon PostgreSQL)](#cloud-deployment-vercel--neon-postgresql)
- [Contributing](#contributing)
- [Roadmap](#roadmap)
- [License](#license)

---

## Live Platform

- **Web Application:** [https://thermalbank-kappa.vercel.app](https://thermalbank-kappa.vercel.app)
- **Interactive OpenAPI / Swagger UI:** [https://thermalbank-kappa.vercel.app/api/v1/docs](https://thermalbank-kappa.vercel.app/api/v1/docs)
- **Backend Readiness Probe:** [https://thermalbank-kappa.vercel.app/api/v1/health](https://thermalbank-kappa.vercel.app/api/v1/health)

The production deployment runs end-to-end against **Neon PostgreSQL**, executing live thermodynamic simulations, conservation verification, scenario comparisons, matching/optimization workflows, and full facility CRUD persistence (`DEMO_PROTECT_MUTATIONS=false`).

---

## Core Capabilities & Industrial Applications

- **Industrial Heat Recovery Estimation:** Evaluates gross waste thermal power (`kW`), recoverable thermal capacity (`kW` / `kWh`), capture losses, and unrecovered stack exhaust across factory operating schedules (`start_hour`, `end_hour`, `days_per_week`, `capacity_factor`), availability factors, and ambient temperatures ([`recovery.py`](simulation-engine/thermalbank_engine/recovery.py)).
- **Internal Process Reuse & Eco-Park Heat Networking:** Matches thermal producers with consumers through heat-exchanger pinch constraints (`delivery_temp_c - min_temp_approach_c >= required_temperature_c`), 3D Euclidean pipeline routing, and distance-scaled thermal losses ([`transfer.py`](simulation-engine/thermalbank_engine/transfer.py)).
- **Molten-Salt Thermal Energy Storage (TES):** Simulates tank charging, discharging, charge/discharge power ceilings, state-of-charge operating envelopes (`[min_soc_pct, max_soc_pct]`), compound hourly standby thermal decay, and second-law source-to-storage temperature compatibility ([`storage.py`](simulation-engine/thermalbank_engine/storage.py)).
- **Organic Rankine Cycle (ORC) Power Generation:** Computes Kelvin-domain Carnot derating relative to ambient rejection temperatures without unphysical efficiency floors, models part-load performance and auxiliary parasitic consumption, and outputs net electrical generation (`kWh`) alongside condenser rejected heat ([`orc.py`](simulation-engine/thermalbank_engine/orc.py)).
- **Conservation-Verified Energy Accounting:** Prevents heat double-allocation across targets and checks six coupled thermodynamic conservation equations on every run within `CONSERVATION_TOLERANCE_KWH = 1e-3` kWh ([`energy_balance.py`](simulation-engine/thermalbank_engine/energy_balance.py)).
- **AI Matching, Heuristic Allocation & Advisory Engine:** Ranks compatible source-demand pairs, proposes constrained multi-objective dispatch plans (`cost_minimization`, `co2_minimization`, `exergy_maximization`) validated by the physics engine, forecasts facility heat demand (`schedule_capacity_baseline_v1` or uploaded historical series), and generates actionable engineering advisories ([`ai-engine/`](ai-engine/README.md)).
- **3D Spatial Industrial Digital Twin:** Renders custom 3D plant geometries (cement kiln, steel meltshop, textile dyeing mill, food processing plant), heat exchangers, insulated transfer and cool-return pipelines, molten-salt storage fill level, and speed-scaled ORC rotors directly from `SimulationResult.visualization`—including Fullscreen Presentation Mode with live telemetry overlays and in-scene re-simulation controls ([`frontend/src/digital-twin/`](frontend/src/digital-twin/README.md)).
- **Economic & Environmental Comparison:** Quantifies avoided thermal fuel expenses, displaced grid electricity revenue, avoided $\text{CO}_2$ emissions (`kg`), and multi-scenario delta comparisons across persisted simulation runs.

---

## Data Sources, Processing & Provenance

ThermalBank separates **configurable plant engineering inputs**, **seed baseline profiles**, and **calculated physics outputs** cleanly:

1. **Operator-Configured Facility & Equipment Records (PostgreSQL / SQLite):**
   - Users and energy planners create, edit, and manage factory sites, 3D coordinates, shift schedules, exhaust streams, process demands, TES tanks, and ORC turbines directly through the web interface or `/api/v1` endpoints.
   - Before entering the solver, [`backend/app/services/simulation_service.py`](backend/app/services/simulation_service.py) normalizes coordinates, validates finite bounds, verifies thermodynamic consistency (e.g., `recoverable_power_kw <= thermal_power_kw`, `min_recoverable_temp_c < temperature_c`), and checks timestep budgets (`<= 10,000` steps).
2. **Baseline Multi-Sector Eco-Park Profiles ([`backend/app/database/seed.py`](backend/app/database/seed.py) & [`shared/sample-data/industrial-park.json`](shared/sample-data/industrial-park.json)):**
   - Fresh environments can optionally initialize four representative baseline facilities spanning four industrial sectors—`Atlas Cement Works (Simulated)` (`340 °C` kiln exhaust, `1,800 kW` gross / `1,350 kW` recoverable), `Vanguard Steel Mill (Simulated)` (`420 °C` EAF off-gas, `1,500 kW` / `1,100 kW` recoverable + `180 °C` scrap preheating), `LoomCraft Textiles (Simulated)` (`145 °C` dyeing steam demand), and `FreshPeak Foods (Simulated)` (`110 °C` pasteurization loop)—paired with a `10,000 kWh` central molten-salt bank (`320 °C`) and `1,500 kW` R245fa ORC turbine.
   - These seeded records carry explicit `(Simulated)` provenance labels to indicate that default baseline plant profiles represent structured engineering parameters rather than live SCADA plant sensor feeds.
3. **Computed Simulation Telemetry:**
   - All energy flows (`kWh`), pipeline heat losses, storage state-of-charge trajectories, ORC electrical generation, cost savings, and avoided emissions are **thermodynamic simulation results** computed deterministically from configured facility parameters.

---

## How It Works: Physics & System Architecture

```mermaid
flowchart LR
    DB["PostgreSQL (Neon) / SQLite"] -->|"SQLAlchemy Entities"| API["FastAPI Backend (/api/v1)"]
    API -->|"Matching & Heuristic Planning"| AI["AI & Optimization Engine"]
    AI -->|"Candidate HeatAllocations"| SIM["Thermal Simulation Engine (NumPy)"]
    API -->|"Validated Facility, Storage & ORC Inputs"| SIM
    SIM -->|"Energy-Balanced SimulationResult"| API
    API -->|"Persisted Result Payload"| DB
    API -->|"REST JSON"| UI["React Dashboard & Recharts"]
    API -->|"VisualizationData"| TWIN["3D Digital Twin (Three.js / R3F)"]
```

### Conversion from Raw Inputs to Energy-Flow Telemetry
1. **Entity Ingestion:** [`simulation_service.py`](backend/app/services/simulation_service.py) fetches active factories, sources, demands, storage, and ORC settings from PostgreSQL/SQLite and maps them into strongly typed `SimulationEngineInput` dataclasses.
2. **Schedule & Capacity Resolution:** At each simulation timestep (`dt`), [`simulation.py`](simulation-engine/thermalbank_engine/simulation.py) evaluates `is_factory_operating()` against each plant's daily shift window and `days_per_week`, converting rated thermal power (`kW`) into step energy (`kWh = kW * dt`).
3. **Sequential Allocation & AI Re-Validation:**
   - In `rule_based` mode, recoverable heat cascades cleanly from same-factory internal reuse $\to$ lowest-loss pinch-compatible inter-factory transfers $\to$ TES charging $\to$ ORC electrical conversion $\to$ explicitly tracked rejected heat.
   - In optimization modes (`cost_minimization`, `co2_minimization`, `exergy_maximization`), [`optimizer.py`](ai-engine/optimization/optimizer.py) proposes score-ranked allocations that `simulation.py` clamps to physical power budgets, re-checks against pipeline cooling & shift availability per timestep, and falls back explicitly to `rule_based` if unavailable.
4. **3D Digital Twin Binding:** `SimulationResult.visualization` streams node powers (`kW`), pipe flow rates (`kW`), temperatures (`°C`), pipe loss warnings, TES `fill_pct`, and ORC `operating_status` straight into React Three Fiber visuals—with zero thermal physics computed in the frontend.

---

## Simulation & Energy Conservation Methodology

ThermalBank enforces strict separation of instantaneous thermal **power (`kW`)** and integrated **energy (`kWh`)** across five physical modules verified in [`energy_balance.py`](simulation-engine/thermalbank_engine/energy_balance.py) within `CONSERVATION_TOLERANCE_KWH = 1e-3` kWh:

1. **Waste Heat Recovery (`recovery.py`):** Applies factory availability factors, schedule capacity factors, and ambient/minimum recoverable temperature derating to partition gross exhaust into `total_recoverable_heat_kwh` and `unrecoverable_heat_kwh`.
2. **Inter-Facility Pipeline Transfer (`transfer.py`):** Computes 3D plant-to-plant distance, distance-scaled fractional loss (`pipe_loss_per_100m_pct`), fluid temperature drop toward ambient, and heat-exchanger pinch feasibility (`delivery_temp_c - min_temp_approach_c >= required_temperature_c`).
3. **Thermal Energy Storage (`storage.py`):** Enforces `[min_soc_pct, max_soc_pct]` capacity bounds, maximum charge/discharge power limits, charge/discharge efficiencies, compound hourly standby decay `1 - (1 - hourly_loss_pct / 100) ** dt`, and source-to-storage second-law temperature compatibility (`delivery_temp_c - min_temp_approach_c >= operating_temp_c`).
4. **ORC Power Conversion (`orc.py`):** Evaluates Kelvin Carnot ratio relative to ambient rejection temperature and nominal input temperature, applies part-load scaling and parasitic power deductions (`parasitic_load_pct`), and outputs net electrical `kWh` plus condenser rejected heat.
5. **Global Energy Balance (`energy_balance.py`):** Asserts zero non-physical creation or double-counting across six conservation checks:
   - `waste = recoverable + unrecovered`
   - `recoverable = internal_reuse + primary_transfer_sent + storage_charged + orc_heat_input + direct_rejected`
   - `storage_discharged = storage_to_factory_delivered + discharge_pipe_losses`
   - `primary_transfer_sent = primary_transfer_delivered + primary_transfer_losses`
   - `storage_final - storage_initial = storage_charged - storage_discharged - storage_losses`
   - `orc_heat_input = orc_electricity_generated + orc_rejected_heat`

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend & 3D** | React 18, TypeScript 5, Vite 5, Tailwind CSS, Radix UI (`@radix-ui/*`), Recharts 2, Three.js (`three`), React Three Fiber (`@react-three/fiber`), Drei (`@react-three/drei`), Lucide Icons |
| **Backend API** | Python, FastAPI, Pydantic v2, pydantic-settings, SQLAlchemy 2, Alembic 1, Uvicorn, PyYAML |
| **Simulation & AI** | NumPy, Python standard-library numerical heuristics & typed domain dataclasses |
| **Database** | Neon PostgreSQL (`psycopg[binary]` 3.x) for cloud persistence; SQLite for offline local development |
| **Deployment & Contracts** | Single-project Vercel multi-service (`vercel.json` Vite static frontend + Python ASGI `api/index.py`), OpenAPI 3.0 contract validation |
| **Testing** | Pytest, `httpx`, Python `unittest`, Vitest 2, React Testing Library, JSDOM |

---

## Project Structure

Strict module ownership and contract-first integration rules are documented in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and [`docs/FILE_OWNERSHIP.md`](docs/FILE_OWNERSHIP.md).

```text
thermalbank/
├── api/
│   └── index.py                      # Vercel Python serverless ASGI entrypoint wrapping backend app
├── backend/
│   ├── alembic/                      # Alembic migration environment & schema revision 0001_initial_schema.py
│   ├── app/
│   │   ├── api/routes.py             # FastAPI /api/v1 REST endpoints
│   │   ├── database/                 # SQLAlchemy engine/session (Neon pooler + SQLite) & baseline seed script
│   │   ├── models/domain.py          # 6 ORM tables (factories, heat_sources, heat_demands, storage_configs, orc_configs, simulation_runs)
│   │   ├── schemas/domain.py         # Pydantic v2 schemas + cross-field thermodynamic validators
│   │   ├── services/                 # DB-to-engine adapters & simulation/AI orchestration
│   │   └── main.py                   # App lifecycle, CORS, optional mutation guard, compute rate limiter, /api/v1/health
│   ├── tests/                        # Backend API, schema contract, Alembic/Postgres & production config tests
│   └── requirements.txt
├── simulation-engine/
│   ├── thermalbank_engine/           # recovery, transfer, storage, orc, rejected_heat, energy_balance, simulation
│   ├── tests/                        # 32 thermodynamic, schedule, conservation & integration tests
│   └── requirements.txt
├── ai-engine/
│   ├── matching/                     # Temperature- & distance-aware source-demand compatibility matching
│   ├── optimization/                 # Cost / CO2 / recovery heuristic allocation planner
│   ├── forecasting/                  # Historical-series / schedule-capacity thermal demand forecaster
│   ├── recommendations/              # Actionable waste-heat utilization advisor
│   └── tests/                        # AI contract & forecaster tests
├── frontend/
│   ├── src/
│   │   ├── digital-twin/             # React Three Fiber eco-park scene, factory geometries, pipes, TES tank, ORC unit
│   │   ├── pages/                    # Overview, Factories, Heat Sources/Demands, Allocation, Simulation, Storage, ORC, AI Insights, Analytics, Settings
│   │   ├── components/               # Recharts charts, validated CRUD forms, DigitalTwinPanel & Fullscreen overlay
│   │   ├── services/                 # Typed API client with retry handling & field-level validation formatting
│   │   └── lib/env.ts                # Vite runtime config & production URL guard
│   ├── package.json
│   └── vite.config.ts
├── shared/
│   ├── contracts/                    # openapi.yaml + simulation, AI, visualization & data-model contracts
│   ├── types/frontend-types.ts       # Generated TypeScript interfaces mirroring OpenAPI
│   ├── sample-data/industrial-park.json
│   └── scripts/validate_contracts.py # Cross-module OpenAPI/Python/TypeScript validator
├── docs/                             # Architecture, API, Database Setup, Deployment & Walkthrough guides
├── vercel.json                       # Single-project Vercel multi-service configuration
├── requirements.txt                  # Root runtime dependencies for Vercel Python serverless bundle
└── .env.example                      # Documented environment variable template
```

---

## Getting Started (Local Development)

Local development runs natively without Docker using Python, Node.js, and SQLite (or a Neon PostgreSQL connection).

### Prerequisites
- **Python 3.12+**
- **Node.js 22.x** (`engines.node` in [`frontend/package.json`](frontend/package.json)) and `npm`

### 1. Clone & Configure Template
```bash
git clone https://github.com/Hunter-of-pros/thermalbank.git
cd thermalbank
cp .env.example .env
```

### 2. Backend Setup (Local SQLite)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt -r ../simulation-engine/requirements.txt -r ../ai-engine/requirements.txt
```

Initialize schema via Alembic and optionally populate baseline factory profiles:
```bash
DATABASE_URL=sqlite:///./thermalbank.db .venv/bin/alembic upgrade head
DATABASE_URL=sqlite:///./thermalbank.db PYTHONPATH=. .venv/bin/python -m app.database.seed
```
> If upgrading a pre-Alembic local `backend/thermalbank.db`, stamp revision `0001_initial_schema` instead of recreating the file—see [`docs/DATABASE_SETUP.md`](docs/DATABASE_SETUP.md).

Run the FastAPI server from `backend/`:
```bash
DATABASE_URL=sqlite:///./thermalbank.db ENVIRONMENT=development AUTO_INIT_DB=true AUTO_SEED_DEMO_DATA=true \
  PYTHONPATH=.:../simulation-engine:../ai-engine \
  .venv/bin/uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### 3. Frontend Setup
In a separate terminal:
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Open **`http://localhost:5173`** (`frontend/.env.example` targets `http://localhost:8000/api/v1` locally).

### 4. Connecting Locally to Neon PostgreSQL
1. Run migrations against your **Direct** Neon URI (non-`-pooler`):
   ```bash
   cd backend
   DATABASE_URL="postgresql://<user>:<password>@<direct-host>.aws.neon.tech/<dbname>?sslmode=require" \
     .venv/bin/alembic upgrade head
   ```
2. Boot the backend with `ENVIRONMENT=production`, `AUTO_INIT_DB=false`, `AUTO_SEED_DEMO_DATA=false`, and your **Pooled** (`-pooler`) Neon URI. [`backend/app/database/session.py`](backend/app/database/session.py) normalizes `postgresql://` to `postgresql+psycopg://` and configures `prepare_threshold=None` automatically on `-pooler` hosts.

---

## Environment Variables

Templates are tracked in [`.env.example`](.env.example) and [`frontend/.env.example`](frontend/.env.example). Keep `.env`, `.env.local`, database credentials, and `DEMO_ADMIN_KEY` strictly outside Git.

### Backend Variables
| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `DATABASE_URL` | Prod: Yes | `sqlite:///./thermalbank.db` | Local SQLite file or Neon PostgreSQL URI (`Direct` for migrations, `-pooler` for serverless runtime) |
| `POSTGRES_SCHEMA` | No | `public` | PostgreSQL schema identifier (use `public` on PgBouncer `-pooler` connections) |
| `ENVIRONMENT` | No | `development` | `development` or `production` (governs startup DB init/seeding defaults) |
| `AUTO_INIT_DB` | No | `true` in dev / `false` in prod | Disables startup `create_all()` in production so Alembic manages DDL |
| `AUTO_SEED_DEMO_DATA` | No | `true` in dev / `false` in prod | Controls optional startup seeding of baseline factory profiles |
| `CORS_ORIGINS` | Prod: Yes | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed origins (wildcard `*` disables `allow_credentials`) |
| `DEMO_PROTECT_MUTATIONS` | No | `false` | `false` enables full factory/equipment edits; `true` locks persistent writes (`403`) unless `X-Demo-Admin-Key` matches `DEMO_ADMIN_KEY` |
| `DEMO_ADMIN_KEY` | Optional | Empty | Admin override secret checked via `hmac.compare_digest` when `DEMO_PROTECT_MUTATIONS=true` |
| `RATE_LIMIT_PER_MINUTE` | No | `60` | Per-IP sliding-window limit for POST simulation/optimization endpoints (`0` disables) |
| `TRUSTED_PROXY_HOPS` | No | `1` | Trusted reverse-proxy depth when resolving IP from `X-Forwarded-For` |
| `LOG_LEVEL` | No | `INFO` | Application log level |
| `BACKEND_HOST` / `BACKEND_PORT` / `PORT` | No | `0.0.0.0` / `8000` | Bind host and port when launching [`backend/app/main.py`](backend/app/main.py) directly |
| `SIMULATION_CONSERVATION_TOLERANCE_KWH` | No | `0.001` | Conservation verification tolerance reference |
| `AI_SOLVER_TIMEOUT_SECONDS` | No | `15` | Solver timeout configuration reference |

### Frontend Variables (`Vite`)
| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | Prod: Yes | `http://localhost:8000/api/v1` (dev only) | Backend base URL (`https://...` or `/api/v1`; normalized automatically to `/api/v1`) |
| `REQUIRE_VITE_API_BASE_URL` | Recommended in Prod | Unset | When `"true"`, aborts production builds if `VITE_API_BASE_URL` is missing |
| `VITE_USE_MOCK` | No | `false` | Optional offline dev-only data mode (`import.meta.env.PROD` hard-forces this `false`) |

---

## API Documentation

- **Base URL:** `/api/v1` (Production: `https://thermalbank-kappa.vercel.app/api/v1`)
- **Swagger UI & OpenAPI Spec:** `/api/v1/docs` (`openapi_url`: `/api/v1/openapi.json`)
- **Formal Specification:** [`shared/contracts/openapi.yaml`](shared/contracts/openapi.yaml) (**27 routes**, **59 schemas**) & [`docs/API_DOCUMENTATION.md`](docs/API_DOCUMENTATION.md)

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

### Example API Calls
```bash
curl -s https://thermalbank-kappa.vercel.app/api/v1/health
```

```bash
curl -s -X POST https://thermalbank-kappa.vercel.app/api/v1/simulation/run \
  -H "Content-Type: application/json" \
  -d '{
    "scenario_name": "24h Eco-Park Recovery Analysis",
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

## Testing & Verification

Automated test suites execute locally against deterministic SQLite/in-memory fixtures alongside OpenAPI contract parity checks and TypeScript/Vite production builds:

| Suite | Command | Verified Result |
| --- | --- | --- |
| **Simulation Engine** | `python3 -m unittest discover -s simulation-engine/tests -p "test_*.py"` | `32` tests passed (`OK`) |
| **AI Engine** | `PYTHONPATH=ai-engine backend/.venv/bin/python -m pytest ai-engine/tests/ -q` | `3 passed` |
| **Backend API, DB & Config** | `cd backend && .venv/bin/python -m pytest tests/ -q` | `17 passed` |
| **Shared Contract Parity** | `python3 shared/scripts/validate_contracts.py` | Passed (`27` routes, `59` schemas, TS & Python parity) |
| **Frontend Typecheck, Tests & Build** | `cd frontend && npm run typecheck && npm run test && npm run build` | `tsc --noEmit` clean; `5` test files, `14` tests passed; Vite build succeeded |

---

## Cloud Deployment (Vercel + Neon PostgreSQL)

ThermalBank deploys as a unified **single-project Vercel application** backed by **Neon PostgreSQL**:

- **Unified Routing ([`vercel.json`](vercel.json)):** Builds the Vite SPA from `frontend/` (`frontend/dist`) for client UI routes while routing `/api/:path*` to [`api/index.py`](api/index.py) (`maxDuration: 60`), bundling `backend/app/**`, `simulation-engine/thermalbank_engine/**`, and `ai-engine/**` with dependencies from [`requirements.txt`](requirements.txt).
- **Neon PostgreSQL Split Endpoints ([`docs/DATABASE_SETUP.md`](docs/DATABASE_SETUP.md)):**
  - **Direct URI:** Runs `alembic upgrade head` (and optional baseline seeding).
  - **Pooled URI (`-pooler`):** Configured in Vercel Production `DATABASE_URL`; [`backend/app/database/session.py`](backend/app/database/session.py) automatically sets `prepare_threshold=None` for PgBouncer transaction pooling.
- **Production Environment Settings:** `ENVIRONMENT=production`, `AUTO_INIT_DB=false`, `AUTO_SEED_DEMO_DATA=false`, `DEMO_PROTECT_MUTATIONS=false` (editable mode, or `true` for protected public-demo mode), `CORS_ORIGINS=https://thermalbank-kappa.vercel.app`, `VITE_API_BASE_URL=https://thermalbank-kappa.vercel.app`, `REQUIRE_VITE_API_BASE_URL=true`, `VITE_USE_MOCK=false`.

See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for the complete deployment guide.

---

## Contributing

1. Branch off the active integration/production branch (never commit directly to `main`).
2. Keep module changes inside assigned boundaries ([`docs/FILE_OWNERSHIP.md`](docs/FILE_OWNERSHIP.md), [`docs/DEVELOPMENT_WORKFLOW.md`](docs/DEVELOPMENT_WORKFLOW.md)).
3. Update [`shared/contracts/openapi.yaml`](shared/contracts/openapi.yaml) first for any API schema change and regenerate TypeScript DTOs via `cd frontend && npm run sync-types`.
4. Run all verification suites listed above before opening a pull request ([`docs/INTEGRATION_GUIDE.md`](docs/INTEGRATION_GUIDE.md)).

---

## Roadmap

Planned extensions beyond the current release include:
- Real-time industrial SCADA / MQTT telemetry connectors for metered plant streams.
- Time-series historical demand learning and multi-period MILP storage dispatch optimization.
- Transient pipeline thermal inertia and stratified thermocline TES modeling.
- Distributed Redis-backed rate limiting and multi-tenant role-based access control.

---

## License

No open-source license has been specified for this repository (no `LICENSE` file is present). All rights remain with the repository authors unless a license file is explicitly added.
