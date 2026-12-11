"""Independent backend API tests using SQLite in-memory database."""

import os

os.environ["DATABASE_URL"] = "sqlite:///./test_thermalbank.db"

from fastapi.testclient import TestClient

from app.main import app


def test_health_and_seeded_endpoints() -> None:
    with TestClient(app) as client:
        res = client.get("/api/v1/health")
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "healthy"
        assert body["database"] == "connected"

        # Seeded factories
        factories_res = client.get("/api/v1/factories")
        assert factories_res.status_code == 200
        factories = factories_res.json()
        assert len(factories) >= 4

        # Seeded storage & ORC
        storage_res = client.get("/api/v1/storage")
        assert storage_res.status_code == 200
        assert storage_res.json()["medium"] == "molten_salt"

        orc_res = client.get("/api/v1/orc/config")
        assert orc_res.status_code == 200
        assert orc_res.json()["working_fluid"] == "r245fa"


def test_factory_heat_source_and_demand_crud() -> None:
    with TestClient(app) as client:
        # Create factory
        create_res = client.post(
            "/api/v1/factories",
            json={
                "name": "Test Glassworks",
                "factory_type": "cement",
                "role": "producer",
                "description": "Test facility",
                "coordinates": {"x_m": 10.0, "y_m": 0.0, "z_m": 20.0},
                "operating_schedule": {"start_hour": 0, "end_hour": 24, "days_per_week": 7, "capacity_factor": 0.9},
                "is_active": True,
            },
        )
        assert create_res.status_code == 201
        factory_id = create_res.json()["id"]

        # Create heat source
        hs_res = client.post(
            f"/api/v1/factories/{factory_id}/heat-sources",
            json={
                "name": "Furnace Exhaust",
                "source_type": "kiln_exhaust",
                "thermal_power_kw": 1000.0,
                "recoverable_power_kw": 750.0,
                "temperature_c": 320.0,
                "min_recoverable_temp_c": 120.0,
                "availability_factor": 0.95,
                "is_active": True,
            },
        )
        assert hs_res.status_code == 201
        source_id = hs_res.json()["id"]

        # Create heat demand
        hd_res = client.post(
            f"/api/v1/factories/{factory_id}/heat-demands",
            json={
                "name": "Preheating Loop",
                "process_type": "preheating",
                "required_power_kw": 300.0,
                "required_temperature_c": 130.0,
                "priority": 2,
                "flexible": True,
                "is_active": True,
            },
        )
        assert hd_res.status_code == 201
        demand_id = hd_res.json()["id"]

        # Delete demand, source, factory
        assert client.delete(f"/api/v1/heat-demands/{demand_id}").status_code == 204
        assert client.delete(f"/api/v1/heat-sources/{source_id}").status_code == 204
        assert client.delete(f"/api/v1/factories/{factory_id}").status_code == 204
        assert client.get(f"/api/v1/factories/{factory_id}").status_code == 404
