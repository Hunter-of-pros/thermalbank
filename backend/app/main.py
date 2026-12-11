"""Backend FastAPI entrypoint (owned by Member 2)."""

from datetime import datetime, timezone

from fastapi import FastAPI

from app.api.routes import router as api_v1_router
from app.schemas.domain import HealthResponse

app = FastAPI(
    title="ThermalBank API",
    version="1.0.0",
    openapi_url="/api/v1/openapi.json",
    docs_url="/api/v1/docs",
)

app.include_router(api_v1_router, prefix="/api/v1")


@app.get("/api/v1/health", response_model=HealthResponse, tags=["System"])
def health_check() -> HealthResponse:
    """Basic readiness probe; Member 2 wires DB, simulation-engine, and ai-engine checks."""
    return HealthResponse(
        status="healthy",
        version="1.0.0",
        database="disconnected",
        simulation_engine="ready",
        ai_engine="ready",
        timestamp=datetime.now(timezone.utc),
    )
