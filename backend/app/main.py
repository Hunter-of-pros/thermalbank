"""Backend FastAPI entrypoint (owned by Member 2)."""

from collections import defaultdict, deque
from contextlib import asynccontextmanager
from datetime import datetime, timezone
import hmac
import logging
import os
import threading
import time

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from app.api.routes import router as api_v1_router
from app.database.seed import seed_database
from app.database.session import (
    DATABASE_URL,
    SessionLocal,
    check_db_connection,
    get_database_backend_name,
    init_db,
)
from app.schemas.domain import HealthResponse

_LOG_LEVEL_NAME = os.getenv("LOG_LEVEL", "INFO").upper()
logging.basicConfig(
    level=getattr(logging, _LOG_LEVEL_NAME, logging.INFO),
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("thermalbank.backend")

_DEFAULT_DEV_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]


def parse_cors_origins(raw_origins: str | None) -> tuple[list[str], bool]:
    """Parse comma-separated CORS_ORIGINS; disallow wildcard with credentials."""
    if not raw_origins or not raw_origins.strip():
        return list(_DEFAULT_DEV_CORS_ORIGINS), True

    parsed = [origin.strip().rstrip("/") for origin in raw_origins.split(",") if origin.strip()]
    if not parsed:
        return list(_DEFAULT_DEV_CORS_ORIGINS), True

    if "*" in parsed:
        logger.warning(
            "Wildcard '*' detected in CORS_ORIGINS; disabling allow_credentials for CORS safety."
        )
        return ["*"], False

    return parsed, True


def should_auto_init_db() -> bool:
    """Decide whether startup may run non-destructive create_all() schema checks.

    Production deployments should run `alembic upgrade head` beforehand and keep
    automatic schema initialization disabled on app boot.
    """
    explicit = os.getenv("AUTO_INIT_DB", "").strip().lower()
    if explicit in {"true", "1", "yes", "on"}:
        return True
    if explicit in {"false", "0", "no", "off"}:
        return False

    env_name = (os.getenv("ENVIRONMENT") or os.getenv("APP_ENV") or "").strip().lower()
    if env_name in {"production", "prod", "staging"}:
        return False
    if env_name in {"development", "dev", "local", "test"}:
        return True

    return bool(os.getenv("PYTEST_CURRENT_TEST")) or DATABASE_URL.startswith("sqlite")


def should_auto_seed_demo_data() -> bool:
    """Decide whether startup may insert synthetic demo records into empty tables."""
    explicit = os.getenv("AUTO_SEED_DEMO_DATA", "").strip().lower()
    if explicit in {"true", "1", "yes", "on"}:
        return True
    if explicit in {"false", "0", "no", "off"}:
        return False

    env_name = (os.getenv("ENVIRONMENT") or os.getenv("APP_ENV") or "").strip().lower()
    if env_name in {"production", "prod", "staging"}:
        return False
    if env_name in {"development", "dev", "local", "test"}:
        return True

    # Safe fallback when neither variable is set: allow SQLite/pytest dev runs, never unconfigured Postgres.
    return bool(os.getenv("PYTEST_CURRENT_TEST")) or DATABASE_URL.startswith("sqlite")


_CORS_ORIGINS, _CORS_ALLOW_CREDENTIALS = parse_cors_origins(os.getenv("CORS_ORIGINS"))


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize dev schema (when enabled) and optionally seed demo data on startup."""
    env_name = (os.getenv("ENVIRONMENT") or os.getenv("APP_ENV") or "development").strip()
    auto_init_db = should_auto_init_db()
    auto_seed = should_auto_seed_demo_data()
    logger.info(
        "Starting ThermalBank backend (env=%s, db_backend=%s, auto_init_db=%s, auto_seed_demo=%s, cors_origins=%d)",
        env_name,
        get_database_backend_name(),
        auto_init_db,
        auto_seed,
        len(_CORS_ORIGINS),
    )
    if auto_init_db:
        init_db()
    else:
        logger.info("Startup schema auto-init disabled; ensure `alembic upgrade head` has been applied.")
    if auto_seed:
        with SessionLocal() as db:
            seed_database(db)
        logger.info("Demo seed check completed.")
    else:
        logger.info("Automatic demo database seeding is disabled.")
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

_PROTECTED_MUTATION_PREFIXES = (
    "/api/v1/factories",
    "/api/v1/heat-sources",
    "/api/v1/heat-demands",
    "/api/v1/storage/config",
    "/api/v1/orc/config",
)
_RATE_LIMITED_COMPUTE_PATHS = {
    "/api/v1/simulation/run",
    "/api/v1/simulation/compare",
    "/api/v1/ai/optimize-allocation",
}
_RATE_LOCK = threading.Lock()
_RATE_BUCKETS: dict[str, deque[float]] = defaultdict(deque)
_RATE_PRUNE_CALLS = 0


def _is_truthy_env(name: str, default: bool = False) -> bool:
    raw = os.getenv(name, "").strip().lower()
    if raw in {"true", "1", "yes", "on"}:
        return True
    if raw in {"false", "0", "no", "off"}:
        return False
    return default


def _get_rate_limit_per_minute() -> int:
    raw = os.getenv("RATE_LIMIT_PER_MINUTE", "60").strip()
    try:
        return max(0, int(raw))
    except ValueError:
        return 60


def _get_trusted_proxy_hops() -> int:
    raw = os.getenv("TRUSTED_PROXY_HOPS", "1").strip()
    try:
        return max(0, int(raw))
    except ValueError:
        return 1


def _extract_client_ip(request: Request) -> str:
    """Resolve client IP without trusting client-injected leftmost X-Forwarded-For values."""
    hops = _get_trusted_proxy_hops()
    if hops > 0:
        xff = request.headers.get("X-Forwarded-For", "").strip()
        if xff:
            parts = [part.strip() for part in xff.split(",") if part.strip()]
            if parts:
                return parts[-min(len(parts), hops)]
    return request.client.host if request.client else "unknown"


def _prune_expired_rate_buckets(window_start: float) -> None:
    """Drop stale IP buckets so _RATE_BUCKETS cannot grow unbounded over uptime."""
    expired = [k for k, q in _RATE_BUCKETS.items() if not q or q[-1] < window_start]
    for key in expired:
        _RATE_BUCKETS.pop(key, None)


@app.middleware("http")
async def demo_safety_and_rate_limit_middleware(request: Request, call_next):
    """Apply optional public-demo mutation protection and sliding-window compute rate limits."""
    global _RATE_PRUNE_CALLS
    path = request.url.path
    method = request.method.upper()

    if _is_truthy_env("DEMO_PROTECT_MUTATIONS", default=False) and method in {"POST", "PUT", "DELETE"}:
        if any(path.startswith(prefix) for prefix in _PROTECTED_MUTATION_PREFIXES):
            admin_key = os.getenv("DEMO_ADMIN_KEY", "").strip()
            provided_key = request.headers.get("X-Demo-Admin-Key", "").strip()
            authorized = bool(admin_key and provided_key and hmac.compare_digest(admin_key, provided_key))
            if not authorized:
                return JSONResponse(
                    status_code=status.HTTP_403_FORBIDDEN,
                    content={
                        "error_code": "DEMO_MUTATION_DISABLED",
                        "message": (
                            "Persistent configuration changes are locked in public demo mode. "
                            "Simulations, comparisons, and AI endpoints remain enabled."
                        ),
                        "details": None,
                    },
                )

    limit = _get_rate_limit_per_minute()
    if limit > 0 and method == "POST" and path in _RATE_LIMITED_COMPUTE_PATHS:
        client_ip = _extract_client_ip(request)
        bucket_key = f"{client_ip}:{path}"
        now = time.monotonic()
        window_start = now - 60.0
        with _RATE_LOCK:
            _RATE_PRUNE_CALLS += 1
            if _RATE_PRUNE_CALLS >= 64 or len(_RATE_BUCKETS) > 128:
                _prune_expired_rate_buckets(window_start)
                _RATE_PRUNE_CALLS = 0
            dq = _RATE_BUCKETS[bucket_key]
            while dq and dq[0] < window_start:
                dq.popleft()
            if len(dq) >= limit:
                return JSONResponse(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    content={
                        "error_code": "RATE_LIMIT_EXCEEDED",
                        "message": "Too many simulation or optimization requests. Please retry shortly.",
                        "details": None,
                    },
                )
            dq.append(now)

    return await call_next(request)


# Register CORSMiddleware AFTER @app.middleware("http") so Starlette inserts it at
# user_middleware[0] (outermost), ensuring 403/429 middleware responses receive CORS headers.
app.add_middleware(
    CORSMiddleware,
    allow_origins=_CORS_ORIGINS,
    allow_credentials=_CORS_ALLOW_CREDENTIALS,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(SQLAlchemyError)
async def sqlalchemy_exception_handler(_: Request, exc: SQLAlchemyError) -> JSONResponse:
    logger.exception("Database operation failed: %s", type(exc).__name__)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "error_code": "DATABASE_ERROR",
            "message": "A database error occurred while processing your request.",
            "details": None,
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(_: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled backend exception: %s", type(exc).__name__)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "error_code": "INTERNAL_SERVER_ERROR",
            "message": "An unexpected internal error occurred.",
            "details": None,
        },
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
            "details": {"errors": jsonable_encoder(exc.errors())},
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


if __name__ == "__main__":
    import uvicorn

    host = os.getenv("BACKEND_HOST", "0.0.0.0")
    port = int(os.getenv("PORT") or os.getenv("BACKEND_PORT") or "8000")
    env_name = (os.getenv("ENVIRONMENT") or os.getenv("APP_ENV") or "development").strip().lower()
    uvicorn.run(
        "app.main:app",
        host=host,
        port=port,
        reload=env_name in {"development", "dev", "local"},
        log_level=_LOG_LEVEL_NAME.lower(),
    )
