# Backend & Database Module (Member 2)

**Owner**: Member 2 — Backend & Database Development
**Owned Path**: `backend/`

## Responsibilities
- FastAPI REST endpoints (`app/api/`).
- PostgreSQL + SQLAlchemy ORM schema (`app/models/`, `app/database/`).
- Pydantic v2 request/response validation (`app/schemas/`).
- Orchestration calling `simulation-engine` and `ai-engine` (`app/services/`).

## Strict Rules
1. Keep `app/schemas/domain.py` aligned 1:1 with `shared/contracts/openapi.yaml`.
2. Never duplicate thermodynamic calculations — call `thermalbank_engine.simulation.run_simulation()`.
3. Never implement ML/optimization logic in backend services — call `ai-engine`.

## Setup & Testing
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt -r ../simulation-engine/requirements.txt -r ../ai-engine/requirements.txt

# Local SQLite development run (with schema auto-init & demo seed enabled)
DATABASE_URL=sqlite:///./thermalbank.db ENVIRONMENT=development AUTO_INIT_DB=true AUTO_SEED_DEMO_DATA=true \
  PYTHONPATH=../backend:../simulation-engine:../ai-engine \
  uvicorn app.main:app --reload --port 8000

# Alembic migrations (run before app boot in staging/production)
DATABASE_URL=sqlite:///./thermalbank.db .venv/bin/alembic upgrade head

# Explicit demo seeding (separated from migrations and production startup)
DATABASE_URL=sqlite:///./thermalbank.db PYTHONPATH=../backend .venv/bin/python -m app.database.seed

# Production startup (expects `alembic upgrade head` already ran; disables DDL & demo seeding)
ENVIRONMENT=production AUTO_INIT_DB=false AUTO_SEED_DEMO_DATA=false \
  CORS_ORIGINS=https://your-frontend.example.com \
  PYTHONPATH=/app/backend:/app/simulation-engine:/app/ai-engine \
  uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}

pytest
```

## Database Notes
- Detailed setup and migration steps (local SQLite, managed PostgreSQL without Docker, stamping existing SQLite DBs, and `simulation_runs.duration_hours` parity): see [`docs/DATABASE_SETUP.md`](../docs/DATABASE_SETUP.md).
