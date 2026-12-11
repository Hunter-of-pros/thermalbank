#!/usr/bin/env python3
"""Automated contract & consistency verification for ThermalBank."""

from __future__ import annotations

import ast
import json
import subprocess
import sys
from pathlib import Path
from typing import Any

import jsonschema
import yaml

ROOT = Path(__file__).resolve().parents[2]
OPENAPI_PATH = ROOT / "shared" / "contracts" / "openapi.yaml"
SAMPLE_DATA_PATH = ROOT / "shared" / "sample-data" / "industrial-park.json"
BACKEND_DOMAIN_PATH = ROOT / "backend" / "app" / "schemas" / "domain.py"

EXPECTED_ENDPOINTS = {
    ("GET", "/health"),
    ("GET", "/factories"),
    ("GET", "/factories/{factory_id}"),
    ("POST", "/factories"),
    ("PUT", "/factories/{factory_id}"),
    ("DELETE", "/factories/{factory_id}"),
    ("GET", "/factories/{factory_id}/heat-sources"),
    ("POST", "/factories/{factory_id}/heat-sources"),
    ("PUT", "/heat-sources/{source_id}"),
    ("DELETE", "/heat-sources/{source_id}"),
    ("GET", "/factories/{factory_id}/heat-demands"),
    ("POST", "/factories/{factory_id}/heat-demands"),
    ("PUT", "/heat-demands/{demand_id}"),
    ("DELETE", "/heat-demands/{demand_id}"),
    ("POST", "/simulation/run"),
    ("GET", "/simulation/{simulation_id}"),
    ("POST", "/simulation/compare"),
    ("GET", "/storage"),
    ("PUT", "/storage/config"),
    ("POST", "/storage/simulate"),
    ("GET", "/orc/config"),
    ("PUT", "/orc/config"),
    ("POST", "/orc/simulate"),
    ("POST", "/ai/match-heat"),
    ("POST", "/ai/optimize-allocation"),
    ("POST", "/ai/forecast"),
    ("GET", "/recommendations"),
}

REQUIRED_DOMAIN_MODELS = {
    "Factory",
    "HeatSource",
    "HeatDemand",
    "StorageConfiguration",
    "ORCConfiguration",
    "SimulationSettings",
    "SimulationRequest",
    "SimulationResult",
    "HeatAllocation",
    "EnergyBalance",
    "HeatTransfer",
    "Recommendation",
    "ForecastResult",
    "VisualizationData",
}


def resolve_schema_for_jsonschema(spec: dict[str, Any], schema_name: str) -> dict[str, Any]:
    """Convert OpenAPI 3.1 schema component into a self-contained JSON Schema Draft 2020-12."""
    return {
        "$schema": "https://json-schema.org/draft/2020-12/schema",
        "$ref": f"#/components/schemas/{schema_name}",
        "components": spec["components"],
    }


def check_openapi_endpoints_and_examples(spec: dict[str, Any]) -> None:
    paths = spec.get("paths", {})
    found_endpoints: set[tuple[str, str]] = set()
    http_methods = {"get", "post", "put", "delete", "patch"}

    for path, path_item in paths.items():
        for method, op in path_item.items():
            if method.lower() not in http_methods:
                continue
            found_endpoints.add((method.upper(), path))
            # Validate inline requestBody example if present
            req_body = op.get("requestBody", {})
            app_json = req_body.get("content", {}).get("application/json", {})
            if "example" in app_json and "$ref" in app_json.get("schema", {}):
                schema_name = app_json["schema"]["$ref"].split("/")[-1]
                validator_schema = resolve_schema_for_jsonschema(spec, schema_name)
                jsonschema.validate(instance=app_json["example"], schema=validator_schema)

    missing = EXPECTED_ENDPOINTS - found_endpoints
    assert not missing, f"Missing endpoints in openapi.yaml: {sorted(missing)}"
    print(f"[PASS] OpenAPI endpoints ({len(found_endpoints)} routes) and request examples valid.")


def check_frontend_types_sync() -> None:
    result = subprocess.run(
        [sys.executable, str(ROOT / "shared" / "scripts" / "generate_frontend_types.py"), "--check"],
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode != 0:
        raise AssertionError(result.stderr.strip() or result.stdout.strip())
    print(f"[PASS] {result.stdout.strip()}")


def check_backend_pydantic_ast(spec: dict[str, Any]) -> None:
    tree = ast.parse(BACKEND_DOMAIN_PATH.read_text(encoding="utf-8"))
    classes = {
        node.name: {
            stmt.target.id
            for stmt in node.body
            if isinstance(stmt, ast.AnnAssign) and isinstance(stmt.target, ast.Name)
        }
        for node in tree.body
        if isinstance(node, ast.ClassDef)
    }

    schemas = spec["components"]["schemas"]
    missing_models = sorted(set(schemas.keys()) - set(classes.keys()))
    assert not missing_models, f"Missing classes in backend/app/schemas/domain.py: {missing_models}"

    for name in REQUIRED_DOMAIN_MODELS:
        schema_props = set(schemas[name].get("properties", {}).keys())
        class_fields = classes[name]
        missing_fields = sorted(schema_props - class_fields)
        assert not missing_fields, f"Model {name} in domain.py missing fields: {missing_fields}"

    print(f"[PASS] Backend domain.py mirrors all {len(schemas)} OpenAPI schemas and fields.")


def check_sample_data(spec: dict[str, Any]) -> None:
    data = json.loads(SAMPLE_DATA_PATH.read_text(encoding="utf-8"))
    assert data.get("_metadata", {}).get("is_simulated") is True, "Sample data must be flagged simulated."

    factory_types = {f["factory_type"] for f in data["factories"]}
    assert factory_types == {"cement", "steel", "textile", "food_processing"}, (
        f"Expected all 4 factory types, got {factory_types}"
    )

    for factory in data["factories"]:
        jsonschema.validate(factory, resolve_schema_for_jsonschema(spec, "Factory"))
    for source in data["heat_sources"]:
        jsonschema.validate(source, resolve_schema_for_jsonschema(spec, "HeatSource"))
        assert source["recoverable_power_kw"] <= source["thermal_power_kw"]
        assert source["min_recoverable_temp_c"] < source["temperature_c"]
    for demand in data["heat_demands"]:
        jsonschema.validate(demand, resolve_schema_for_jsonschema(spec, "HeatDemand"))

    storage = data["storage_configuration"]
    jsonschema.validate(storage, resolve_schema_for_jsonschema(spec, "StorageConfiguration"))
    assert storage["initial_energy_kwh"] <= storage["capacity_kwh"]
    assert storage["min_soc_pct"] < storage["max_soc_pct"]

    orc = data["orc_configuration"]
    jsonschema.validate(orc, resolve_schema_for_jsonschema(spec, "ORCConfiguration"))
    assert orc["min_input_temp_c"] < orc["nominal_input_temp_c"]
    assert orc["min_thermal_input_kw"] < orc["max_thermal_input_kw"]

    sim_req = data["default_simulation_request"]
    jsonschema.validate(sim_req, resolve_schema_for_jsonschema(spec, "SimulationRequest"))
    print("[PASS] Sample data validated against OpenAPI schemas & thermodynamic bounds.")


def check_engine_interfaces() -> None:
    sys.path.insert(0, str(ROOT / "simulation-engine"))
    sys.path.insert(0, str(ROOT / "ai-engine"))

    from thermalbank_engine import run_simulation
    from thermalbank_engine.contracts import EnergyBalanceData
    from thermalbank_engine.energy_balance import verify_energy_balance
    from forecasting import forecast_heat_demand
    from matching import match_heat_sources_and_demands
    from optimization import optimize_heat_allocation
    from recommendations import generate_recommendations

    assert callable(run_simulation)
    assert callable(match_heat_sources_and_demands)
    assert callable(optimize_heat_allocation)
    assert callable(forecast_heat_demand)
    assert callable(generate_recommendations)

    balanced = EnergyBalanceData(
        total_waste_heat_kwh=1000.0,
        total_recoverable_heat_kwh=800.0,
        unrecoverable_heat_kwh=200.0,
        internal_reuse_kwh=300.0,
        transferred_heat_sent_kwh=200.0,
        transferred_heat_delivered_kwh=190.0,
        transfer_losses_kwh=10.0,
        storage_charged_kwh=150.0,
        storage_discharged_kwh=0.0,
        storage_losses_kwh=5.0,
        storage_net_delta_kwh=145.0,
        orc_thermal_input_kwh=100.0,
        electricity_generated_kwh=18.0,
        orc_rejected_heat_kwh=82.0,
        rejected_heat_kwh=50.0,
        conservation_residual_kwh=0.0,
        is_balanced=True,
        energy_savings_usd=50.0,
        co2_avoided_kg=120.0,
    )
    verify_energy_balance(balanced)
    print("[PASS] Simulation engine & AI engine interfaces + energy conservation helper verified.")


def main() -> int:
    spec = yaml.safe_load(OPENAPI_PATH.read_text(encoding="utf-8"))
    check_openapi_endpoints_and_examples(spec)
    check_frontend_types_sync()
    check_backend_pydantic_ast(spec)
    check_sample_data(spec)
    check_engine_interfaces()
    print("\nALL THERMALBANK CONTRACT CHECKS PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
