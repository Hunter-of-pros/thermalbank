"""End-to-end backend API -> simulation-engine integration tests (Phase 4)."""

import os
import tempfile
from pathlib import Path
from uuid import UUID

_TMP_DIR = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = f"sqlite:///{Path(_TMP_DIR.name) / 'test_integration.db'}"

from fastapi.testclient import TestClient

from app.main import app


def _base_settings(duration_hours: float = 24.0) -> dict:
    return {
        "duration_hours": duration_hours,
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
    }


def _assert_conserved_and_vis_matches(body: dict) -> None:
    eb = body["energy_balance"]
    assert eb["is_balanced"] is True
    assert abs(eb["conservation_residual_kwh"]) <= 1e-3

    vis = body["visualization"]
    assert vis is not None
    assert vis["simulation_id"] == body["simulation_id"]
    assert abs(vis["storage_fill_pct"] - body["storage_state"]["fill_pct"]) <= 1e-4
    assert abs(vis["storage_energy_kwh"] - body["storage_state"]["final_energy_kwh"]) <= 1e-4
    assert vis["orc_operating_status"] == body["orc_state"]["operating_status"]


def test_five_simulation_scenarios_end_to_end() -> None:
    with TestClient(app) as client:
        storage_cfg = client.get("/api/v1/storage").json()
        orc_cfg = client.get("/api/v1/orc/config").json()

        # 1. Four-hour excess heat scenario (producer factories only)
        res_4h_excess = client.post(
            "/api/v1/simulation/run",
            json={
                "scenario_name": "4h Excess Heat",
                "factory_ids": [
                    "11111111-1111-4111-8111-111111111101",
                    "11111111-1111-4111-8111-111111111102",
                ],
                "settings": _base_settings(duration_hours=4.0),
                "include_visualization": True,
            },
        )
        assert res_4h_excess.status_code == 200
        b1 = res_4h_excess.json()
        _assert_conserved_and_vis_matches(b1)
        assert b1["energy_balance"]["storage_charged_kwh"] > 0.0
        assert len(b1["timestep_series"]) == 4

        # 2. Twenty-four-hour baseline scenario + GET retrieval
        res_24h = client.post(
            "/api/v1/simulation/run",
            json={
                "scenario_name": "24h Baseline",
                "factory_ids": None,
                "settings": _base_settings(duration_hours=24.0),
                "include_visualization": True,
            },
        )
        assert res_24h.status_code == 200
        b2 = res_24h.json()
        _assert_conserved_and_vis_matches(b2)
        assert UUID(b2["simulation_id"])
        assert len(b2["timestep_series"]) == 24
        assert b2["energy_balance"]["transferred_heat_delivered_kwh"] > 0.0

        get_res = client.get(f"/api/v1/simulation/{b2['simulation_id']}")
        assert get_res.status_code == 200
        assert get_res.json()["simulation_id"] == b2["simulation_id"]

        # 3. Twenty-four-hour high-demand scenario
        high_dem_res = client.post(
            "/api/v1/factories/11111111-1111-4111-8111-111111111103/heat-demands",
            json={
                "name": "High Load Stenter Expansion",
                "process_type": "drying",
                "required_power_kw": 3500.0,
                "required_temperature_c": 140.0,
                "priority": 1,
                "flexible": False,
                "is_active": True,
            },
        )
        assert high_dem_res.status_code == 201
        high_dem_id = high_dem_res.json()["id"]

        res_high_dem = client.post(
            "/api/v1/simulation/run",
            json={
                "scenario_name": "24h High Demand",
                "factory_ids": None,
                "settings": _base_settings(duration_hours=24.0),
                "include_visualization": True,
            },
        )
        assert res_high_dem.status_code == 200
        b3 = res_high_dem.json()
        _assert_conserved_and_vis_matches(b3)
        assert b3["energy_balance"]["transferred_heat_delivered_kwh"] > b2["energy_balance"]["transferred_heat_delivered_kwh"]
        assert client.delete(f"/api/v1/heat-demands/{high_dem_id}").status_code == 204

        # 4. Scenario with no heat sources (consumer-only factories)
        res_no_src = client.post(
            "/api/v1/simulation/run",
            json={
                "scenario_name": "No Heat Sources",
                "factory_ids": [
                    "11111111-1111-4111-8111-111111111103",
                    "11111111-1111-4111-8111-111111111104",
                ],
                "settings": _base_settings(duration_hours=24.0),
                "include_visualization": True,
            },
        )
        assert res_no_src.status_code == 200
        b4 = res_no_src.json()
        _assert_conserved_and_vis_matches(b4)
        assert b4["energy_balance"]["total_waste_heat_kwh"] == 0.0
        assert b4["energy_balance"]["storage_discharged_kwh"] > 0.0
        assert b4["storage_state"]["final_energy_kwh"] < b4["storage_state"]["initial_energy_kwh"]

        # 5. Different initial storage SOC values (20% vs 75% on 4h run)
        low_soc_cfg = {**storage_cfg, "initial_energy_kwh": storage_cfg["capacity_kwh"] * 0.20}
        high_soc_cfg = {**storage_cfg, "initial_energy_kwh": storage_cfg["capacity_kwh"] * 0.75}

        b5_low = client.post(
            "/api/v1/simulation/run",
            json={
                "scenario_name": "4h Initial SOC 20%",
                "settings": _base_settings(duration_hours=4.0),
                "storage_override": low_soc_cfg,
                "orc_override": orc_cfg,
                "include_visualization": True,
            },
        ).json()
        b5_high = client.post(
            "/api/v1/simulation/run",
            json={
                "scenario_name": "4h Initial SOC 75%",
                "settings": _base_settings(duration_hours=4.0),
                "storage_override": high_soc_cfg,
                "orc_override": orc_cfg,
                "include_visualization": True,
            },
        ).json()
        _assert_conserved_and_vis_matches(b5_low)
        _assert_conserved_and_vis_matches(b5_high)
        assert b5_low["storage_state"]["fill_pct"] != b5_high["storage_state"]["fill_pct"]
        assert b5_low["visualization"]["storage_fill_pct"] != b5_high["visualization"]["storage_fill_pct"]

        # Compare endpoint check
        cmp_res = client.post(
            "/api/v1/simulation/compare",
            json={
                "baseline_simulation_id": b2["simulation_id"],
                "candidate_simulation_ids": [b3["simulation_id"]],
            },
        )
        assert cmp_res.status_code == 200
        assert len(cmp_res.json()["comparisons"]) == 1

        # Standalone storage & ORC simulate endpoints
        st_sim = client.post(
            "/api/v1/storage/simulate",
            json={
                "timestep_hours": 1.0,
                "charge_power_profile_kw": [1000.0, 1000.0],
                "discharge_power_profile_kw": [0.0, 500.0],
            },
        )
        assert st_sim.status_code == 200
        assert len(st_sim.json()["soc_series_pct"]) == 2

        orc_sim = client.post(
            "/api/v1/orc/simulate",
            json={
                "thermal_input_kw": 1000.0,
                "source_temp_c": 240.0,
                "duration_hours": 4.0,
                "ambient_temp_c": 28.0,
            },
        )
        assert orc_sim.status_code == 200
        assert orc_sim.json()["net_electricity_kwh"] > 0.0


def test_db_mutation_changes_simulation_and_invalid_db_records_error_cleanly() -> None:
    from app.database.session import SessionLocal
    from app.models.domain import FactoryModel, HeatSourceModel

    with TestClient(app) as client:
        cement_id = "11111111-1111-4111-8111-111111111101"
        src_res = client.get(f"/api/v1/factories/{cement_id}/heat-sources")
        assert src_res.status_code == 200
        cement_src = src_res.json()[0]
        original_recoverable = cement_src["recoverable_power_kw"]

        before = client.post(
            "/api/v1/simulation/run",
            json={
                "scenario_name": "DB Before Mutation",
                "settings": _base_settings(duration_hours=4.0),
                "include_visualization": True,
            },
        )
        assert before.status_code == 200
        before_body = before.json()

        # Mutate DB record via API and verify simulation output & visualization change
        mutated_recoverable = round(original_recoverable * 0.5, 2)
        upd = client.put(
            f"/api/v1/heat-sources/{cement_src['id']}",
            json={"recoverable_power_kw": mutated_recoverable},
        )
        assert upd.status_code == 200

        after = client.post(
            "/api/v1/simulation/run",
            json={
                "scenario_name": "DB After Mutation",
                "settings": _base_settings(duration_hours=4.0),
                "include_visualization": True,
            },
        )
        assert after.status_code == 200
        after_body = after.json()
        _assert_conserved_and_vis_matches(after_body)
        assert (
            after_body["energy_balance"]["total_recoverable_heat_kwh"]
            < before_body["energy_balance"]["total_recoverable_heat_kwh"]
        )

        # Verify persistence round-trip via GET /simulation/{id}
        persisted = client.get(f"/api/v1/simulation/{after_body['simulation_id']}")
        assert persisted.status_code == 200
        assert (
            persisted.json()["energy_balance"]["total_recoverable_heat_kwh"]
            == after_body["energy_balance"]["total_recoverable_heat_kwh"]
        )

        # Restore original heat source value
        restore = client.put(
            f"/api/v1/heat-sources/{cement_src['id']}",
            json={"recoverable_power_kw": original_recoverable},
        )
        assert restore.status_code == 200

        # Unknown factory_ids -> 404 FACTORIES_NOT_FOUND
        missing_res = client.post(
            "/api/v1/simulation/run",
            json={
                "scenario_name": "Missing Factory",
                "factory_ids": ["99999999-9999-4999-8999-999999999999"],
                "settings": _base_settings(duration_hours=4.0),
            },
        )
        assert missing_res.status_code == 404
        assert missing_res.json()["error_code"] == "FACTORIES_NOT_FOUND"

        # Empty factory_ids -> 400 NO_FACTORIES_SELECTED
        empty_res = client.post(
            "/api/v1/simulation/run",
            json={
                "scenario_name": "Empty Factory List",
                "factory_ids": [],
                "settings": _base_settings(duration_hours=4.0),
            },
        )
        assert empty_res.status_code == 400
        assert empty_res.json()["error_code"] == "NO_FACTORIES_SELECTED"

        # Corrupted DB record (missing z_m in factory coordinates) -> 400 INVALID_DATABASE_DATA
        with SessionLocal() as db:
            factory_row = db.get(FactoryModel, UUID(cement_id))
            assert factory_row is not None
            saved_coords = dict(factory_row.coordinates)
            factory_row.coordinates = {"x_m": saved_coords["x_m"], "y_m": saved_coords["y_m"]}
            db.commit()
        try:
            corrupt_coords_res = client.post(
                "/api/v1/simulation/run",
                json={"scenario_name": "Corrupt Coords", "settings": _base_settings(duration_hours=4.0)},
            )
            assert corrupt_coords_res.status_code == 400
            assert corrupt_coords_res.json()["error_code"] == "INVALID_DATABASE_DATA"
        finally:
            with SessionLocal() as db:
                factory_row = db.get(FactoryModel, UUID(cement_id))
                assert factory_row is not None
                factory_row.coordinates = saved_coords
                db.commit()

        # Invalid DB heat source bounds (recoverable > thermal) -> 400 INVALID_DATABASE_DATA
        with SessionLocal() as db:
            src_row = db.get(HeatSourceModel, UUID(cement_src["id"]))
            assert src_row is not None
            orig_thermal = src_row.thermal_power_kw
            src_row.recoverable_power_kw = orig_thermal + 500.0
            db.commit()
        try:
            bad_src_res = client.post(
                "/api/v1/simulation/run",
                json={"scenario_name": "Bad Heat Source", "settings": _base_settings(duration_hours=4.0)},
            )
            assert bad_src_res.status_code == 400
            assert bad_src_res.json()["error_code"] == "INVALID_DATABASE_DATA"
        finally:
            with SessionLocal() as db:
                src_row = db.get(HeatSourceModel, UUID(cement_src["id"]))
                assert src_row is not None
                src_row.recoverable_power_kw = original_recoverable
                db.commit()


def test_ai_matching_and_optimization_integrated_with_simulation(monkeypatch) -> None:
    with TestClient(app) as client:
        # 1. AI match-heat returns real temperature-compatible matches on seeded DB factories
        match_res = client.post(
            "/api/v1/ai/match-heat",
            json={"min_temp_approach_c": 15.0, "max_distance_m": 1000.0, "pipe_loss_per_100m_pct": 1.5},
        )
        assert match_res.status_code == 200
        matches = match_res.json()["matches"]
        assert len(matches) >= 1

        # 2. All three AI optimization modes invoke ai-engine and preserve energy conservation
        for mode in ("cost_minimization", "co2_minimization", "exergy_maximization"):
            ai_settings = {**_base_settings(duration_hours=24.0), "optimization_mode": mode}
            ai_run = client.post(
                "/api/v1/simulation/run",
                json={"scenario_name": f"AI Integrated {mode}", "settings": ai_settings, "include_visualization": True},
            )
            assert ai_run.status_code == 200
            ai_body = ai_run.json()
            _assert_conserved_and_vis_matches(ai_body)
            assert ai_body["settings"]["optimization_mode"] == mode
            assert ai_body["energy_balance"]["transferred_heat_delivered_kwh"] > 0.0

        ai_settings = {**_base_settings(duration_hours=24.0), "optimization_mode": "cost_minimization"}

        # 3. If AI optimization fails, backend falls back to rule_based and honestly labels optimization_mode="rule_based"
        import optimization as ai_opt_mod

        def _boom(*args, **kwargs):
            raise RuntimeError("Simulated AI failure")

        monkeypatch.setattr(ai_opt_mod, "optimize_heat_allocation", _boom)
        fallback_run = client.post(
            "/api/v1/simulation/run",
            json={"scenario_name": "AI Fallback Check", "settings": ai_settings, "include_visualization": True},
        )
        assert fallback_run.status_code == 200
        fb_body = fallback_run.json()
        _assert_conserved_and_vis_matches(fb_body)
        assert fb_body["settings"]["optimization_mode"] == "rule_based"
