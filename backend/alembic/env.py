"""Alembic migration environment for ThermalBank (PostgreSQL & SQLite compatible)."""

from __future__ import annotations

from logging.config import fileConfig
import os
from pathlib import Path
import sys

from alembic import context
from sqlalchemy import engine_from_config, pool, text

# Ensure backend/ is on sys.path whether invoked via CLI or programmatically.
_BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from app.database.session import (  # noqa: E402
    Base,
    DATABASE_URL as DEFAULT_DATABASE_URL,
    validate_postgres_schema,
)
from app.models import domain as _domain_models  # noqa: E401, E402

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def _resolve_runtime_url() -> str:
    raw = os.getenv("DATABASE_URL") or config.get_main_option("sqlalchemy.url") or DEFAULT_DATABASE_URL
    if raw.startswith("postgres://"):
        return "postgresql+psycopg://" + raw[len("postgres://") :]
    if raw.startswith("postgresql://"):
        return "postgresql+psycopg://" + raw[len("postgresql://") :]
    return raw


def _resolve_postgres_schema(url: str) -> str | None:
    if url.startswith("sqlite"):
        return None
    raw_schema = os.getenv("POSTGRES_SCHEMA", "public")
    schema = validate_postgres_schema(raw_schema)
    return schema if schema != "public" else None


def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode (emit SQL without opening a DB connection)."""
    url = _resolve_runtime_url()
    schema = _resolve_postgres_schema(url)
    is_sqlite = url.startswith("sqlite")

    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
        render_as_batch=is_sqlite,
        version_table_schema=schema,
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations in 'online' mode against PostgreSQL or SQLite."""
    url = _resolve_runtime_url()
    schema = _resolve_postgres_schema(url)
    is_sqlite = url.startswith("sqlite")

    section = dict(config.get_section(config.config_ini_section, {}) or {})
    section["sqlalchemy.url"] = url

    connect_args: dict[str, object] = {}
    if is_sqlite:
        connect_args = {"check_same_thread": False}
    elif schema:
        connect_args = {"options": f"-c search_path={schema}"}

    connectable = engine_from_config(
        section,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
        connect_args=connect_args,
    )

    with connectable.connect() as connection:
        if schema:
            connection.execute(text(f'CREATE SCHEMA IF NOT EXISTS "{schema}"'))
            connection.commit()

        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
            render_as_batch=is_sqlite,
            version_table_schema=schema,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
