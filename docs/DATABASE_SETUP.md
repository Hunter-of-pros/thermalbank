# ThermalBank Database Setup & Migration Guide

This guide covers local SQLite development, managed PostgreSQL setup (without local Docker), Alembic schema migrations, and safe production initialization.

## 1. Environment Variables

- `DATABASE_URL`:
  - Local SQLite: `sqlite:///./thermalbank.db`
  - Managed PostgreSQL (Neon, Supabase, Render, RDS): `postgresql+psycopg://<user>:<password>@<host>:5432/<dbname>?sslmode=require`
  - (`postgres://` and `postgresql://` URLs are normalized automatically to `postgresql+psycopg://` by `app.database.session.normalize_database_url`.)
- `POSTGRES_SCHEMA` (optional, default `public`): target PostgreSQL schema identifier (`[A-Za-z_][A-Za-z0-9_]*`). Note that some PgBouncer transaction poolers ignore/reject custom `search_path` startup options; keep `public` when using a pooled free-tier endpoint.
- `AUTO_INIT_DB`:
  - `true` in local development (`ENVIRONMENT=development`) to allow non-destructive `Base.metadata.create_all()` on startup.
  - `false` in production (`ENVIRONMENT=production`), where schema changes are managed exclusively by Alembic.
- `AUTO_SEED_DEMO_DATA`:
  - `true` in local development to seed the 4 simulated industrial-park factories on empty databases.
  - `false` in production so live databases never receive synthetic demo records automatically.

## 2. Local SQLite Setup (No Docker Required)

From `backend/`:

```bash
# 1. Create/activate virtualenv and install dependencies
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt -r ../simulation-engine/requirements.txt -r ../ai-engine/requirements.txt

# 2. If starting fresh with a new SQLite file, run Alembic migrations:
DATABASE_URL=sqlite:///./thermalbank.db .venv/bin/alembic upgrade head

# 3. Optional: seed simulated industrial-park demo data explicitly
DATABASE_URL=sqlite:///./thermalbank.db PYTHONPATH=. .venv/bin/python -m app.database.seed

# 4. Run API server
DATABASE_URL=sqlite:///./thermalbank.db ENVIRONMENT=development AUTO_INIT_DB=true AUTO_SEED_DEMO_DATA=true \
  PYTHONPATH=.:../simulation-engine:../ai-engine \
  .venv/bin/uvicorn app.main:app --reload --port 8000
```

### Keeping an Existing Pre-Alembic SQLite Database (`backend/thermalbank.db`)
If your local `backend/thermalbank.db` already has tables and data created prior to Alembic (via `create_all`), do **not** delete or recreate it. Stamp it once so Alembic records revision `0001_initial_schema` without altering existing rows:

```bash
cd backend
DATABASE_URL=sqlite:///./thermalbank.db .venv/bin/alembic stamp 0001_initial_schema
DATABASE_URL=sqlite:///./thermalbank.db .venv/bin/alembic current
```

## 3. Managed Neon PostgreSQL Setup (Free-Tier Hosting, No Local Docker)

1. In [Neon](https://neon.tech), create a project/database (PostgreSQL 16).
2. In the Neon dashboard **Connection Details**, you will see two SSL-enabled connection strings (`?sslmode=require`):
   - **Direct connection** (no `-pooler` in hostname): use this for running `alembic upgrade head` so DDL and migration locks bypass PgBouncer.
   - **Pooled connection** (contains `-pooler` in hostname): ideal for the Render web service runtime (`DATABASE_URL` in Render env vars). Keep `POSTGRES_SCHEMA=public` so PgBouncer transaction pooling does not reject custom startup `search_path` options.
3. Run schema migration **before** booting or exposing the web service:

```bash
cd backend
DATABASE_URL="postgresql://<user>:<password>@<ep-direct-host>.aws.neon.tech/neondb?sslmode=require" \
  .venv/bin/alembic upgrade head
```

*(Both `postgres://...` and `postgresql://...` are normalized automatically to `postgresql+psycopg://...` without needing `psycopg2`.)*

4. Only if provisioning a **public demo** environment that needs the simulated factories, seed explicitly once:

```bash
cd backend
DATABASE_URL="postgresql://<user>:<password>@<ep-direct-host>.aws.neon.tech/neondb?sslmode=require" \
  PYTHONPATH=. .venv/bin/python -m app.database.seed
```

## 4. Production Deployment Sequence

Always execute steps in strict order:
1. **Migrate schema (`release` / pre-deploy command):** `alembic upgrade head` (non-destructive DDL only).
2. **Optional demo seed (demo environments only):** `python -m app.database.seed` (idempotent; skips if `factories` already exist).
3. **Start API service (`ENVIRONMENT=production AUTO_INIT_DB=false AUTO_SEED_DEMO_DATA=false`):**
   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}
   ```
4. **Verify readiness:** `GET /api/v1/health` returns `200` with `"database": "connected"`.

## 5. Known Schema Note: `simulation_runs.duration_hours`

In `0001_initial_schema`, `simulation_runs.duration_hours` is `INTEGER` (`app/models/domain.py`), while `SimulationSettings.duration_hours` in the OpenAPI schema is `float` (`> 0, <= 8760`). Currently `simulation_service.py` stores `int(round(duration_hours))` in the SQL column while preserving the exact `float` inside `result_payload` JSON. A future Alembic migration can widen the column non-destructively (`DOUBLE PRECISION` on Postgres / `batch_alter_table` on SQLite) without losing existing rows.
