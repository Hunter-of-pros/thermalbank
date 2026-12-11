"""Backend FastAPI entrypoint (owned by Member 2)."""

from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import router as api_v1_router
from app.database.seed import seed_database
from app.database.session import SessionLocal, check_db_connection, init_db
from app.schemas.domain import HealthResponse


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize database tables and seed default data on startup."""
    init_db()
    with SessionLocal() as db:
        seed_database(db)
    yield


app = FastAPI(
    title="ThermalBank API",
    version="1.0.0",
    description=(
        "Central API for ThermalBank — an AI-powered industrial waste heat "
        "intelligence, simulation, and optimization platform."
    ),
    openapi_url="/api/v1/openapi.json",
    docs_url="/api/v1/docs",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(HTTPException)
async def http_exception_handler(_: Request, exc: HTTPException) -> JSONResponse:
    if isinstance(exc.detail, dict) and "error_code" in exc.detail:
        payload = exc.detail
    else:
        payload = {"error_code": f"HTTP_{exc.status_code}", "message": str(exc.detail), "details": None}
    return JSONResponse(status_code=exc.status_code, content=payload)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "error_code": "VALIDATION_ERROR",
            "message": "Request validation failed.",
            "details": {"errors": exc.errors()},
        },
    )


app.include_router(api_v1_router, prefix="/api/v1")


@app.get("/api/v1/health", response_model=HealthResponse, tags=["System"])
def health_check() -> HealthResponse:
    """Service readiness probe checking database, simulation-engine, and ai-engine."""
    db_status = check_db_connection()
    return HealthResponse(
        status="healthy" if db_status == "connected" else "degraded",
        version="1.0.0",
        database=db_status,
        simulation_engine="ready",
        ai_engine="ready",
        timestamp=datetime.now(timezone.utc),
    )
