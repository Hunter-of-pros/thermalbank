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

        # Update factory, heat source, heat demand
        upd_fac = client.put(
            f"/api/v1/factories/{factory_id}",
            json={"name": "Updated Glassworks", "is_active": True},
        )
        assert upd_fac.status_code == 200
        assert upd_fac.json()["name"] == "Updated Glassworks"

        upd_hs = client.put(
            f"/api/v1/heat-sources/{source_id}",
            json={"recoverable_power_kw": 800.0},
        )
        assert upd_hs.status_code == 200
        assert upd_hs.json()["recoverable_power_kw"] == 800.0

        upd_hd = client.put(
            f"/api/v1/heat-demands/{demand_id}",
            json={"required_power_kw": 350.0},
        )
        assert upd_hd.status_code == 200
        assert upd_hd.json()["required_power_kw"] == 350.0

        # Invalid cross-field validation returns 422 instead of 500
        bad_hs = client.post(
            f"/api/v1/factories/{factory_id}/heat-sources",
            json={
                "name": "Invalid Exhaust",
                "source_type": "kiln_exhaust",
                "thermal_power_kw": 500.0,
                "recoverable_power_kw": 700.0,
                "temperature_c": 300.0,
                "min_recoverable_temp_c": 120.0,
            },
        )
        assert bad_hs.status_code == 422

        # Storage & ORC config updates (restored afterward)
        orig_storage = client.get("/api/v1/storage").json()
        upd_storage = client.put(
            "/api/v1/storage/config",
            json={"name": "Temporary Edited Storage"},
        )
        assert upd_storage.status_code == 200
        assert upd_storage.json()["name"] == "Temporary Edited Storage"
        assert (
            client.put("/api/v1/storage/config", json={"name": orig_storage["name"]}).status_code
            == 200
        )

        orig_orc = client.get("/api/v1/orc/config").json()
        upd_orc = client.put(
            "/api/v1/orc/config",
            json={"name": "Temporary Edited ORC"},
        )
        assert upd_orc.status_code == 200
        assert upd_orc.json()["name"] == "Temporary Edited ORC"
        assert client.put("/api/v1/orc/config", json={"name": orig_orc["name"]}).status_code == 200

        # Delete demand, source, factory
        assert client.delete(f"/api/v1/heat-demands/{demand_id}").status_code == 204
        assert client.delete(f"/api/v1/heat-sources/{source_id}").status_code == 204
        assert client.delete(f"/api/v1/factories/{factory_id}").status_code == 204
        assert client.get(f"/api/v1/factories/{factory_id}").status_code == 404


def test_ai_and_simulation_endpoints() -> None:
    with TestClient(app) as client:
        factories = client.get("/api/v1/factories").json()
        assert len(factories) >= 1
        factory_id = factories[0]["id"]

        sim_cfg = {
            "duration_hours": 24,
            "timestep_hours": 1.0,
            "ambient_temp_c": 25.0,
            "optimization_mode": "cost_minimization",
            "enable_storage": True,
            "enable_orc": True,
            "internal_reuse_priority_pct": 80.0,
            "pipe_loss_per_100m_pct": 1.5,
            "min_temp_approach_c": 10.0,
            "electricity_price_usd_per_kwh": 0.12,
            "fuel_price_usd_per_kwh_thermal": 0.05,
            "co2_emission_factor_kg_per_kwh_thermal": 0.202,
            "co2_emission_factor_kg_per_kwh_electric": 0.45,
        }

        match_res = client.post(
            "/api/v1/ai/match-heat",
            json={"min_temp_approach_c": 10, "max_distance_m": 1000, "pipe_loss_per_100m_pct": 1.5},
        )
        assert match_res.status_code == 200
        assert "matches" in match_res.json()

        opt_res = client.post(
            "/api/v1/ai/optimize-allocation",
            json={"simulation_settings": sim_cfg, "objective": "maximize_savings"},
        )
        assert opt_res.status_code == 200
        assert opt_res.json()["solver_status"] == "feasible"

        fc_res = client.post(
            "/api/v1/ai/forecast",
            json={"factory_id": factory_id, "horizon_hours": 24},
        )
        assert fc_res.status_code == 200
        assert len(fc_res.json()["points"]) == 24

        rec_res = client.get("/api/v1/recommendations")
        assert rec_res.status_code == 200
        assert len(rec_res.json()) >= 1

        sim_res = client.post(
            "/api/v1/simulation/run",
            json={"scenario_name": "Pytest Run", "settings": sim_cfg},
        )
        assert sim_res.status_code == 200
        assert sim_res.json()["status"] == "completed"
