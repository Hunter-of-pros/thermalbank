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
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
pytest
```
