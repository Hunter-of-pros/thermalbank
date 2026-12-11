# ThermalBank — Free-Tier Cloud Deployment Guide (Neon + Render + Vercel)

This guide defines the exact native-Python / static-SPA deployment workflow (no local Docker required).

---

## Verification Boundary

- **Verified locally (offline/SQLite):** Backend & engine unit/integration tests, Alembic SQLite migration round-trip, offline PostgreSQL DDL emission, frontend TypeScript + Vitest + Vite production build (`frontend/dist/`), and OpenAPI contract validation.
- **Requires user credentials & cloud dashboards:** Creating Neon database, setting secrets/URLs in Render and Vercel dashboards, executing `alembic upgrade head` against live Neon PostgreSQL, and verifying live deployed cloud URLs.
- **Requires user approval:** Committing, pushing to GitHub, merging into `main`, and deploying cloud services.

---

## Step-by-Step Deployment Sequence

### 1. Create Neon PostgreSQL Database *(Cloud Dashboard + Credentials)*
1. Create a free-tier PostgreSQL 16 project in Neon.
2. Save the **Direct connection string** (`postgresql://<user>:<password>@<direct-host>/neondb?sslmode=require`) for migrations and the **Pooled connection string** (`-pooler` hostname) for Render runtime.

### 2. Run Alembic Migrations Against Neon *(Local Terminal w/ Neon Credentials)*
Run migrations **before** starting the Render backend:

```bash
cd backend
DATABASE_URL="postgresql://<user>:<password>@<direct-host>/neondb?sslmode=require" \
  .venv/bin/alembic upgrade head
```

### 3. Seed Demo Data Intentionally (Public Demo Only)
Only run this if the Neon database is for the public demo (never run automatically on production boot):

```bash
cd backend
DATABASE_URL="postgresql://<user>:<password>@<direct-host>/neondb?sslmode=require" \
  PYTHONPATH=. .venv/bin/python -m app.database.seed
```

### 4. Deploy Backend to Render (Native Python, Free Tier) *(Cloud Dashboard)*
Either import [`render.yaml`](../render.yaml) as a Render Blueprint or create a **Web Service** manually:
- **Runtime:** Python (`PYTHON_VERSION=3.12.8`)
- **Root Directory:** `.` *(repository root, so `simulation-engine/` and `ai-engine/` are present)*
- **Build Command:**
  ```bash
  pip install --upgrade pip && pip install -r backend/requirements.txt -r simulation-engine/requirements.txt -r ai-engine/requirements.txt
  ```
- **Start Command:**
  ```bash
  PYTHONPATH=backend:simulation-engine:ai-engine uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port $PORT
  ```
- **Health Check Path:** `/api/v1/health`
- **Render Environment Variables:**
  - `PYTHON_VERSION=3.12.8`
  - `ENVIRONMENT=production`
  - `AUTO_INIT_DB=false`
  - `AUTO_SEED_DEMO_DATA=false`
  - `DEMO_PROTECT_MUTATIONS=true` *(locks persistent factory, heat-source, heat-demand, storage-configuration, and ORC-configuration writes; see Public Demo Mutation Lock below)*
  - `DEMO_ADMIN_KEY=<random-admin-secret-if-you-want-to-edit-via-curl>`
  - `RATE_LIMIT_PER_MINUTE=60`
  - `TRUSTED_PROXY_HOPS=1` *(reads the rightmost proxy-appended IP in `X-Forwarded-For` on Render)*
  - `POSTGRES_SCHEMA=public`
  - `LOG_LEVEL=INFO`
  - `DATABASE_URL=<NEON_POOLED_CONNECTION_STRING>`
  - `CORS_ORIGINS=https://<your-vercel-domain>.vercel.app` *(update once Vercel URL is assigned)*

#### Public Demo Mutation Lock (`DEMO_PROTECT_MUTATIONS`)
- When `DEMO_PROTECT_MUTATIONS=true`, persistent configuration edits (`POST`/`PUT`/`DELETE` on `/api/v1/factories*`, `/api/v1/heat-sources*`, `/api/v1/heat-demands*`, `PUT /api/v1/storage/config`, and `PUT /api/v1/orc/config`) return HTTP `403` unless a matching `X-Demo-Admin-Key` header is sent.
- **All judge workflows remain fully enabled:** simulations (`POST /api/v1/simulation/run`, `/simulation/compare`), custom storage/ORC scenario simulations (`POST /api/v1/storage/simulate`, `/orc/simulate`), AI matching/optimization/forecasting/recommendations, all read-only dashboard views, and the 3D Digital Twin.
- If you want to demonstrate creating or editing a factory/storage/ORC config live during a controlled judges session, set `DEMO_PROTECT_MUTATIONS=false` in the Render Dashboard **Environment** settings and trigger a manual restart/redeploy so the updated environment takes effect (switch back to `true` afterward).

### 5. Deploy Frontend to Vercel *(Cloud Dashboard)*
Import the repository into Vercel using [`frontend/vercel.json`](../frontend/vercel.json):
- **Framework Preset:** Vite
- **Root Directory:** `frontend` *(keep Vercel's "Include source files outside of the Root Directory in the Build Step" setting enabled so `../shared` types and sample data resolve cleanly)*
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Vercel Environment Variables:**
  - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com` *(with or without `/api/v1`; normalized automatically)*
  - `REQUIRE_VITE_API_BASE_URL=true` *(recommended so Vercel fails the build immediately if `VITE_API_BASE_URL` is ever empty/missing)*
  - `VITE_USE_MOCK=false`

*(SPA routes such as `/factories`, `/simulation`, `/analytics`, `/orc-energy`, `/thermal-storage`, and `/ai-insights` are rewritten cleanly to `/index.html` by `frontend/vercel.json`.)*

### 6. Configure Production CORS on Render
After Vercel gives you the exact `https://...vercel.app` production URL, ensure Render's `CORS_ORIGINS` matches it exactly (no trailing slash, no wildcard `*` with credentials) and redeploy/restart the Render service.

### 7. Verify Deployed Cloud Endpoints & End-to-End Flow
1. **Wake & check backend health:**
   ```bash
   curl -i https://<your-render-service>.onrender.com/api/v1/health
   ```
   Confirm `HTTP 200` with `"status": "healthy"` and `"database": "connected"` (wait ~30–50s on free-tier cold start).
2. **Verify Swagger docs:** open `https://<your-render-service>.onrender.com/api/v1/docs`.
3. **Verify deployed frontend:** open `https://<your-vercel-domain>.vercel.app` and refresh directly on `/factories`, `/simulation`, and `/analytics`.
4. **Run one complete simulation** from `/simulation` on the deployed frontend and confirm KPI cards, energy balance charts, and the 3D Digital Twin update together.
