"""Alembic migration and PostgreSQL dialect compatibility tests (no local Docker required)."""

from __future__ import annotations

import io
import os
from pathlib import Path
import tempfile

from alembic import command
from alembic.config import Config
import pytest
from sqlalchemy import Integer, create_engine, inspect

os.environ.setdefault("DATABASE_URL", "sqlite:///./test_thermalbank.db")

from app import main  # noqa: E402
from app.models.domain import SimulationRunModel  # noqa: E402

_BACKEND_DIR = Path(__file__).resolve().parents[1]
_ALEMBIC_INI = _BACKEND_DIR / "alembic.ini"


def _make_alembic_cfg(stdout_buf: io.StringIO | None = None) -> Config:
    cfg = Config(str(_ALEMBIC_INI), stdout=stdout_buf or io.StringIO())
    cfg.set_main_option("script_location", str(_BACKEND_DIR / "alembic"))
    return cfg


def test_alembic_upgrade_check_downgrade_roundtrip_on_sqlite(monkeypatch: pytest.MonkeyPatch) -> None:
    """Verify 0001_initial_schema matches ORM models with zero drift and reverses cleanly."""
    with tempfile.TemporaryDirectory() as tmpdir:
        db_url = f"sqlite:///{Path(tmpdir) / 'alembic_roundtrip.db'}"
        monkeypatch.setenv("DATABASE_URL", db_url)
        cfg = _make_alembic_cfg()

        command.upgrade(cfg, "head")
        command.check(cfg)

        eng = create_engine(db_url)
        try:
            tables = set(inspect(eng).get_table_names())
            assert {
                "factories",
                "heat_sources",
                "heat_demands",
                "storage_configs",
                "orc_configs",
                "simulation_runs",
                "alembic_version",
            }.issubset(tables)
        finally:
            eng.dispose()

        command.downgrade(cfg, "base")
        eng = create_engine(db_url)
        try:
            tables_after = set(inspect(eng).get_table_names())
            assert "factories" not in tables_after
            assert "simulation_runs" not in tables_after
        finally:
            eng.dispose()

        command.upgrade(cfg, "head")


def test_alembic_postgresql_offline_ddl_compatibility(
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    """Emit static PostgreSQL DDL from 0001_initial_schema and verify Postgres types & FKs."""
    monkeypatch.setenv(
        "DATABASE_URL",
        "postgresql+psycopg://thermalbank:thermalbank@localhost:5432/thermalbank",
    )
    monkeypatch.setenv("POSTGRES_SCHEMA", "public")

    cfg = _make_alembic_cfg()
    command.upgrade(cfg, "head", sql=True)
    ddl = capsys.readouterr().out

    assert "CREATE TABLE factories" in ddl
    assert "id UUID NOT NULL" in ddl
    assert "coordinates JSON NOT NULL" in ddl
    assert "created_at TIMESTAMP WITH TIME ZONE NOT NULL" in ddl
    assert "FOREIGN KEY(factory_id) REFERENCES factories (id) ON DELETE CASCADE" in ddl
    assert "CREATE INDEX ix_heat_sources_factory_id" in ddl
    assert "CREATE INDEX ix_heat_demands_factory_id" in ddl
    assert "duration_hours INTEGER NOT NULL" in ddl
    assert isinstance(SimulationRunModel.__table__.c.duration_hours.type, Integer)


def test_should_auto_init_db_guards_production(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("AUTO_INIT_DB", raising=False)
    monkeypatch.setenv("ENVIRONMENT", "production")
    assert main.should_auto_init_db() is False

    monkeypatch.setenv("ENVIRONMENT", "development")
    assert main.should_auto_init_db() is True

    monkeypatch.setenv("AUTO_INIT_DB", "false")
    assert main.should_auto_init_db() is False

    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("AUTO_INIT_DB", "true")
    assert main.should_auto_init_db() is True
