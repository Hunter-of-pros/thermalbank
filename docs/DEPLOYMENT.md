# ThermalBank — Cloud Deployment Guide (Vercel + Neon PostgreSQL)

This guide defines the active single-project Vercel + Neon PostgreSQL deployment workflow (no local Docker required).

---

## Architecture Overview

- **Frontend Service:** React + Vite SPA built from `frontend/` (`npm run build` -> `frontend/dist`), with SPA client routes rewritten to `/index.html`.
- **Backend Service:** FastAPI ASGI application exposed via [`api/index.py`](../api/index.py), bundling `backend/app/**`, `simulation-engine/thermalbank_engine/**`, and `ai-engine/**` (`includeFiles` in [`vercel.json`](../vercel.json)) with dependencies installed from [`requirements.txt`](../requirements.txt).
- **Unified Routing:** `/api/:path*` routes directly to the Python serverless backend (`maxDuration: 60`), while all UI routes serve the static frontend on the same Vercel origin ([https://thermalbank-kappa.vercel.app](https://thermalbank-kappa.vercel.app)).
- **Database:** Managed Neon PostgreSQL (`Direct` endpoint for Alembic migrations/seeding; `-pooler` endpoint for serverless runtime queries).

---

## Step-by-Step Deployment Sequence

### 1. Provision Neon PostgreSQL Database
1. Create a free-tier PostgreSQL 16 project in [Neon](https://neon.tech).
2. Save:
   - **Direct connection URI** (`postgresql://<user>:<password>@<direct-host>/neondb?sslmode=require`) for running Alembic migrations and optional seeding.
   - **Pooled connection URI** (`-pooler` hostname) for Vercel serverless runtime `DATABASE_URL`.

### 2. Run Alembic Migrations Against Neon (Direct URL)
Run migrations **before** deploying or exposing the backend:

```bash
cd backend
DATABASE_URL="postgresql://<user>:<password>@<direct-host>/neondb?sslmode=require" \
  .venv/bin/alembic upgrade head
```

### 3. Seed Baseline Facilities Intentionally (Optional)
Run once only if provisioning an environment with the pre-configured baseline industrial-park profiles (skip for empty production setups):

```bash
cd backend
DATABASE_URL="postgresql://<user>:<password>@<direct-host>/neondb?sslmode=require" \
  PYTHONPATH=. .venv/bin/python -m app.database.seed
```

### 4. Configure Vercel Project Environment Variables
In Vercel Project Settings (at the repository root `.` using [`vercel.json`](../vercel.json)):

**Backend / Runtime Environment Variables:**
- `DATABASE_URL=<NEON_POOLED_CONNECTION_STRING>` (must contain `-pooler`; [`backend/app/database/session.py`](../backend/app/database/session.py) automatically applies `prepare_threshold=None` for PgBouncer compatibility)
- `POSTGRES_SCHEMA=public`
- `ENVIRONMENT=production`
- `AUTO_INIT_DB=false`
- `AUTO_SEED_DEMO_DATA=false`
- `DEMO_PROTECT_MUTATIONS=false` *(editable mode enabled; set `true` to lock persistent writes)*
- `DEMO_ADMIN_KEY=<optional-secret-for-admin-header-override-when-protected>`
- `RATE_LIMIT_PER_MINUTE=60`
- `TRUSTED_PROXY_HOPS=1`
- `LOG_LEVEL=INFO`
- `CORS_ORIGINS=https://thermalbank-kappa.vercel.app` *(exact frontend origin without trailing slash)*

**Frontend Build Environment Variables:**
- `VITE_API_BASE_URL=https://thermalbank-kappa.vercel.app` *(normalized automatically to `/api/v1`)*
- `REQUIRE_VITE_API_BASE_URL=true` *(aborts `vite build` immediately if `VITE_API_BASE_URL` is missing or blank)*
- `VITE_USE_MOCK=false`

#### Editable Mode vs. Protected Public-Demo Mode (`DEMO_PROTECT_MUTATIONS`)
- **Editable Mode (`DEMO_PROTECT_MUTATIONS=false`, active configuration):** Allows full factory, heat-source, and heat-demand creation, updates, and deletion (`POST`/`PUT`/`DELETE` on `/api/v1/factories*`, `/api/v1/heat-sources*`, `/api/v1/heat-demands*`), plus singleton equipment configuration updates (`PUT /api/v1/storage/config`, `PUT /api/v1/orc/config`). Rate limiting, CORS, and Pydantic validation remain active.
- **Protected Public-Demo Mode (`DEMO_PROTECT_MUTATIONS=true`):** Locks those persistent write routes (`HTTP 403 DEMO_MUTATION_DISABLED`) unless a matching `X-Demo-Admin-Key` header (`DEMO_ADMIN_KEY`) is supplied. Simulations (`POST /api/v1/simulation/run`, `/simulation/compare`), custom storage/ORC scenario runs (`POST /api/v1/storage/simulate`, `/orc/simulate`), AI matching/optimization/forecasting/recommendations, read-only dashboard views, and the 3D Digital Twin remain enabled in both modes.
- Switching between modes in Vercel Environment Variables requires a redeploy (`vercel deploy --prod`) for serverless functions to pick up the updated setting.

### 5. Deploy to Vercel
From the repository root (with Vercel CLI authenticated and linked):

```bash
vercel deploy --prod
```

*(Ensure [`frontend/vercel.json`](../frontend/vercel.json) is preserved if building standalone, while unified deployment reads root [`vercel.json`](../vercel.json) and ignores test/local artifacts via [`.vercelignore`](../.vercelignore).)*

### 6. Verify Deployed Cloud Endpoints & End-to-End Flow
1. **Check backend health:**
   ```bash
   curl -i https://thermalbank-kappa.vercel.app/api/v1/health
   ```
   Confirm `HTTP/2 200` with `"status": "healthy"` and `"database": "connected"`.
2. **Verify Swagger docs:** open [https://thermalbank-kappa.vercel.app/api/v1/docs](https://thermalbank-kappa.vercel.app/api/v1/docs).
3. **Verify frontend SPA routes:** open [https://thermalbank-kappa.vercel.app](https://thermalbank-kappa.vercel.app) and refresh directly on `/factories`, `/simulation`, `/ai-insights`, and `/analytics`.
4. **Run one complete simulation** from `/simulation` and confirm KPI cards, energy balance charts, and the 3D Digital Twin update together.
