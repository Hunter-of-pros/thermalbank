"""Database session and engine configuration (owned by Member 2)."""

import os
import re
from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

_SCHEMA_NAME_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")


def normalize_database_url(raw_url: str) -> str:
    """Ensure PostgreSQL URLs use the installed psycopg v3 SQLAlchemy dialect."""
    if raw_url.startswith("postgres://"):
        return "postgresql+psycopg://" + raw_url[len("postgres://") :]
    if raw_url.startswith("postgresql://"):
        return "postgresql+psycopg://" + raw_url[len("postgresql://") :]
    return raw_url


def validate_postgres_schema(schema_name: str) -> str:
    """Validate PostgreSQL schema identifier before interpolating into SQL."""
    cleaned = schema_name.strip() or "public"
    if not _SCHEMA_NAME_RE.match(cleaned):
        raise ValueError("POSTGRES_SCHEMA must be a valid SQL identifier (letters, digits, underscore).")
    return cleaned


def get_database_backend_name(url: str | None = None) -> str:
    """Return a credential-free database backend label for safe startup logs."""
    target = url or DATABASE_URL
    if target.startswith("sqlite"):
        return "sqlite"
    if target.startswith("postgresql"):
        return "postgresql"
    return target.split(":", 1)[0]


DATABASE_URL = normalize_database_url(
    os.getenv(
        "DATABASE_URL",
        "postgresql+psycopg://thermalbank:thermalbank@localhost:5432/thermalbank",
    )
)
POSTGRES_SCHEMA = validate_postgres_schema(os.getenv("POSTGRES_SCHEMA", "public"))

_is_sqlite = DATABASE_URL.startswith("sqlite")
if _is_sqlite:
    _connect_args: dict[str, object] = {"check_same_thread": False}
    _engine_kwargs: dict[str, object] = {}
elif POSTGRES_SCHEMA and POSTGRES_SCHEMA != "public":
    _connect_args = {"options": f"-c search_path={POSTGRES_SCHEMA}"}
    _engine_kwargs = {"pool_recycle": 300}
else:
    _connect_args = {}
    _engine_kwargs = {"pool_recycle": 300}

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    connect_args=_connect_args,
    **_engine_kwargs,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy ORM models."""


def get_db() -> Generator[Session, None, None]:
    """Yield a database session with rollback on error and guaranteed close."""
    db = SessionLocal()
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def init_db() -> None:
    """Create the target PostgreSQL schema (if configured) and all database tables."""
    from app.models import domain  # noqa: F401

    if not _is_sqlite and POSTGRES_SCHEMA and POSTGRES_SCHEMA != "public":
        with engine.begin() as conn:
            conn.execute(text(f'CREATE SCHEMA IF NOT EXISTS "{POSTGRES_SCHEMA}"'))

    Base.metadata.create_all(bind=engine)


def check_db_connection() -> str:
    """Return 'connected' if the database responds to SELECT 1, else 'disconnected'."""
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return "connected"
    except Exception:
        return "disconnected"
