"""Database session and engine configuration (owned by Member 2)."""

import os
from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql+psycopg://thermalbank:thermalbank@localhost:5432/thermalbank",
)
POSTGRES_SCHEMA = os.getenv("POSTGRES_SCHEMA", "public")

_is_sqlite = DATABASE_URL.startswith("sqlite")
if _is_sqlite:
    _connect_args: dict[str, object] = {"check_same_thread": False}
elif POSTGRES_SCHEMA and POSTGRES_SCHEMA != "public":
    _connect_args = {"options": f"-c search_path={POSTGRES_SCHEMA}"}
else:
    _connect_args = {}

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    connect_args=_connect_args,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy ORM models."""


def get_db() -> Generator[Session, None, None]:
    """Yield a database session and ensure it is closed after the request."""
    db = SessionLocal()
    try:
        yield db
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
