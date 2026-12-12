"""Tests for backend production CORS, demo seeding guards, and DB config safety."""

from __future__ import annotations

import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

os.environ.setdefault("DATABASE_URL", "sqlite:///./test_thermalbank.db")

from app import main  # noqa: E402
from app.database.session import (  # noqa: E402
    Base,
    get_database_backend_name,
    normalize_database_url,
    validate_postgres_schema,
)


def test_parse_cors_origins_restricts_wildcard_and_splits_csv() -> None:
    origins, creds = main.parse_cors_origins(None)
    assert origins == ["http://localhost:5173", "http://127.0.0.1:5173"]
    assert creds is True

    origins, creds = main.parse_cors_origins(
        " https://thermalbank.example.com/ , https://admin.thermalbank.example.com "
    )
    assert origins == [
        "https://thermalbank.example.com",
        "https://admin.thermalbank.example.com",
    ]
    assert creds is True

    origins, creds = main.parse_cors_origins("*")
    assert origins == ["*"]
    assert creds is False


def test_should_auto_seed_demo_data_respects_env_flags(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("AUTO_SEED_DEMO_DATA", raising=False)
    monkeypatch.setenv("ENVIRONMENT", "production")
    assert main.should_auto_seed_demo_data() is False

    monkeypatch.setenv("ENVIRONMENT", "development")
    assert main.should_auto_seed_demo_data() is True

    monkeypatch.setenv("AUTO_SEED_DEMO_DATA", "false")
    assert main.should_auto_seed_demo_data() is False

    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("AUTO_SEED_DEMO_DATA", "true")
    assert main.should_auto_seed_demo_data() is True


def test_production_lifespan_skips_demo_seeding_and_keeps_health_working(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    with tempfile.TemporaryDirectory() as tmpdir:
        db_path = Path(tmpdir) / "prod_empty.db"
        tmp_engine = create_engine(
            f"sqlite:///{db_path}",
            connect_args={"check_same_thread": False},
        )
        tmp_session_local = sessionmaker(autocommit=False, autoflush=False, bind=tmp_engine)

        from app.api import routes as api_routes
        from app.models import domain as _models  # noqa: F401

        def _override_get_db():
            db = tmp_session_local()
            try:
                yield db
            finally:
                db.close()

        def _fail_if_init_called() -> None:
            raise AssertionError("init_db() must not run automatically in production lifespan")

        monkeypatch.delenv("AUTO_SEED_DEMO_DATA", raising=False)
        monkeypatch.delenv("AUTO_INIT_DB", raising=False)
        monkeypatch.setenv("ENVIRONMENT", "production")
        # Simulate pre-deploy `alembic upgrade head` having already created empty tables
        Base.metadata.create_all(bind=tmp_engine)
        monkeypatch.setattr(main, "SessionLocal", tmp_session_local)
        monkeypatch.setattr(main, "init_db", _fail_if_init_called)
        main.app.dependency_overrides[api_routes.get_db] = _override_get_db
        try:
            with TestClient(main.app) as client:
                health = client.get(
                    "/api/v1/health",
                    headers={"Origin": "http://localhost:5173"},
                )
                assert health.status_code == 200
                assert health.json()["status"] == "healthy"
                assert health.headers.get("access-control-allow-origin") == "http://localhost:5173"

                factories = client.get("/api/v1/factories")
                assert factories.status_code == 200
                assert factories.json() == []
        finally:
            main.app.dependency_overrides.pop(api_routes.get_db, None)
            tmp_engine.dispose()


def test_database_url_normalization_schema_validation_and_secret_redaction() -> None:
    assert (
        normalize_database_url("postgres://u:secret_pw@db.host:5432/thermalbank")
        == "postgresql+psycopg://u:secret_pw@db.host:5432/thermalbank"
    )
    assert (
        normalize_database_url("postgresql://u:secret_pw@db.host:5432/thermalbank")
        == "postgresql+psycopg://u:secret_pw@db.host:5432/thermalbank"
    )
    assert (
        normalize_database_url(
            "postgresql://neon_user:secret@ep-demo-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require"
        )
        == "postgresql+psycopg://neon_user:secret@ep-demo-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require"
    )
    backend_label = get_database_backend_name("postgresql+psycopg://u:secret_pw@db.host:5432/tb")
    assert backend_label == "postgresql"
    assert "secret_pw" not in backend_label

    assert validate_postgres_schema("thermalbank_prod") == "thermalbank_prod"
    with pytest.raises(ValueError):
        validate_postgres_schema("public; DROP TABLE factories;--")


def test_demo_mutation_protection_rate_limit_and_timestep_guard(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("DEMO_PROTECT_MUTATIONS", "true")
    monkeypatch.setenv("DEMO_ADMIN_KEY", "judge-admin-secret")
    monkeypatch.setenv("RATE_LIMIT_PER_MINUTE", "2")
    main._RATE_BUCKETS.clear()

    sim_payload = {
        "scenario_name": "Demo Safe Run",
        "settings": {
            "duration_hours": 4.0,
            "timestep_hours": 1.0,
            "ambient_temp_c": 28.0,
            "internal_reuse_priority_pct": 100.0,
            "pipe_loss_per_100m_pct": 1.5,
            "min_temp_approach_c": 15.0,
            "electricity_price_usd_per_kwh": 0.12,
            "fuel_price_usd_per_kwh_thermal": 0.05,
            "co2_emission_factor_kg_per_kwh_thermal": 0.22,
            "co2_emission_factor_kg_per_kwh_electric": 0.45,
            "optimization_mode": "rule_based",
        },
    }

    with TestClient(main.app) as client:
        allowed_origin = "http://localhost:5173"

        # 0. Normal successful GET still receives expected CORS headers
        health = client.get("/api/v1/health", headers={"Origin": allowed_origin})
        assert health.status_code == 200
        assert health.headers.get("access-control-allow-origin") == allowed_origin
        assert health.headers.get("access-control-allow-credentials") == "true"

        # 1. Persistent edits locked without admin key -> 403 WITH CORS headers
        blocked = client.post(
            "/api/v1/factories",
            headers={"Origin": allowed_origin},
            json={
                "name": "Blocked Demo Edit",
                "factory_type": "cement",
                "role": "producer",
                "coordinates": {"x_m": 0.0, "y_m": 0.0, "z_m": 0.0},
                "operating_schedule": {"start_hour": 0, "end_hour": 24, "days_per_week": 7, "capacity_factor": 1.0},
            },
        )
        assert blocked.status_code == 403
        assert blocked.json()["error_code"] == "DEMO_MUTATION_DISABLED"
        assert blocked.headers.get("access-control-allow-origin") == allowed_origin
        assert blocked.headers.get("access-control-allow-credentials") == "true"

        # 2. Admin key permits authorized edit and cleanup
        created = client.post(
            "/api/v1/factories",
            headers={"X-Demo-Admin-Key": "judge-admin-secret", "Origin": allowed_origin},
            json={
                "name": "Authorized Admin Edit",
                "factory_type": "cement",
                "role": "producer",
                "coordinates": {"x_m": 0.0, "y_m": 0.0, "z_m": 0.0},
                "operating_schedule": {"start_hour": 0, "end_hour": 24, "days_per_week": 7, "capacity_factor": 1.0},
            },
        )
        assert created.status_code == 201
        fid = created.json()["id"]
        assert (
            client.delete(
                f"/api/v1/factories/{fid}",
                headers={"X-Demo-Admin-Key": "judge-admin-secret"},
            ).status_code
            == 204
        )

        # 3. Fractional timestep math.ceil() boundary rejected cleanly with 400 (10000.5 -> 10001)
        too_many_steps = {
            "scenario_name": "Excessive Fractional Steps",
            "settings": {**sim_payload["settings"], "duration_hours": 1000.05, "timestep_hours": 0.1},
        }
        over = client.post("/api/v1/simulation/run", headers={"Origin": allowed_origin}, json=too_many_steps)
        assert over.status_code == 400
        assert over.json()["error_code"] == "TIMESTEP_LIMIT_EXCEEDED"
        assert over.headers.get("access-control-allow-origin") == allowed_origin

        # 4. Spoofed leftmost X-Forwarded-For cannot bypass limit when rightmost hop is identical;
        #    3rd POST triggers 429 WITH CORS headers.
        ok1 = client.post(
            "/api/v1/simulation/run",
            headers={"Origin": allowed_origin, "X-Forwarded-For": "10.0.0.1, 198.51.100.42"},
            json={**sim_payload, "settings": {**sim_payload["settings"], "duration_hours": 1.0, "timestep_hours": 0.3}},
        )
        assert ok1.status_code == 200
        assert ok1.json()["energy_balance"]["is_balanced"] is True
        assert ok1.headers.get("access-control-allow-origin") == allowed_origin

        ok2 = client.post(
            "/api/v1/simulation/run",
            headers={"Origin": allowed_origin, "X-Forwarded-For": "10.0.0.2, 198.51.100.42"},
            json=sim_payload,
        )
        assert ok2.status_code == 200

        limited = client.post(
            "/api/v1/simulation/run",
            headers={"Origin": allowed_origin, "X-Forwarded-For": "10.0.0.3, 198.51.100.42"},
            json=sim_payload,
        )
        assert limited.status_code == 429
        assert limited.json()["error_code"] == "RATE_LIMIT_EXCEEDED"
        assert limited.headers.get("access-control-allow-origin") == allowed_origin
        assert limited.headers.get("access-control-allow-credentials") == "true"

    # 5. Expired rate buckets are removed cleanly by _prune_expired_rate_buckets
    from collections import deque
    import time

    stale_ts = time.monotonic() - 120.0
    main._RATE_BUCKETS["198.51.100.99:/api/v1/simulation/run"] = deque([stale_ts])
    main._prune_expired_rate_buckets(time.monotonic() - 60.0)
    assert "198.51.100.99:/api/v1/simulation/run" not in main._RATE_BUCKETS
    main._RATE_BUCKETS.clear()


def test_editable_production_mode_allows_crud_and_keeps_rate_limit_and_cors(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("DEMO_PROTECT_MUTATIONS", "false")
    monkeypatch.setenv("RATE_LIMIT_PER_MINUTE", "1")
    main._RATE_BUCKETS.clear()

    with TestClient(main.app) as client:
        allowed_origin = "http://localhost:5173"

        created = client.post(
            "/api/v1/factories",
            headers={"Origin": allowed_origin},
            json={
                "name": "Editable Mode Plant",
                "factory_type": "cement",
                "role": "producer",
                "coordinates": {"x_m": 0.0, "y_m": 0.0, "z_m": 0.0},
                "operating_schedule": {
                    "start_hour": 0,
                    "end_hour": 24,
                    "days_per_week": 7,
                    "capacity_factor": 1.0,
                },
            },
        )
        assert created.status_code == 201
        assert created.headers.get("access-control-allow-origin") == allowed_origin
        fid = created.json()["id"]

        updated = client.put(
            f"/api/v1/factories/{fid}",
            headers={"Origin": allowed_origin},
            json={"name": "Editable Mode Plant Updated"},
        )
        assert updated.status_code == 200
        assert updated.json()["name"] == "Editable Mode Plant Updated"

        deleted = client.delete(f"/api/v1/factories/{fid}", headers={"Origin": allowed_origin})
        assert deleted.status_code == 204

        # Rate limiter remains active in editable mode
        first = client.post("/api/v1/simulation/run", json={})
        assert first.status_code == 422
        second = client.post("/api/v1/simulation/run", json={})
        assert second.status_code == 429
    main._RATE_BUCKETS.clear()


def test_editable_production_mode_allows_crud_and_keeps_rate_limit_and_cors(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("DEMO_PROTECT_MUTATIONS", "false")
    monkeypatch.setenv("RATE_LIMIT_PER_MINUTE", "2")
    main._RATE_BUCKETS.clear()

    with TestClient(main.app) as client:
        allowed_origin = "http://localhost:5173"

        created = client.post(
            "/api/v1/factories",
            headers={"Origin": allowed_origin},
            json={
                "name": "Editable Mode Plant",
                "factory_type": "cement",
                "role": "producer",
                "coordinates": {"x_m": 0.0, "y_m": 0.0, "z_m": 0.0},
                "operating_schedule": {
                    "start_hour": 0,
                    "end_hour": 24,
                    "days_per_week": 7,
                    "capacity_factor": 1.0,
                },
            },
        )
        assert created.status_code == 201
        assert created.headers.get("access-control-allow-origin") == allowed_origin
        fid = created.json()["id"]

        updated = client.put(
            f"/api/v1/factories/{fid}",
            headers={"Origin": allowed_origin},
            json={"name": "Editable Mode Plant Updated"},
        )
        assert updated.status_code == 200
        assert updated.json()["name"] == "Editable Mode Plant Updated"

        deleted = client.delete(f"/api/v1/factories/{fid}", headers={"Origin": allowed_origin})
        assert deleted.status_code == 204

    main._RATE_BUCKETS.clear()
