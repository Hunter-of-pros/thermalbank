"""Verify backend Pydantic schemas align with shared/contracts/openapi.yaml."""

from pathlib import Path

import yaml

from app.schemas import domain


def test_openapi_schemas_exist_in_pydantic() -> None:
    spec_path = Path(__file__).resolve().parents[2] / "shared" / "contracts" / "openapi.yaml"
    spec = yaml.safe_load(spec_path.read_text(encoding="utf-8"))
    openapi_schemas = set(spec["components"]["schemas"].keys())
    missing = [name for name in sorted(openapi_schemas) if not hasattr(domain, name)]
    assert not missing, f"Missing Pydantic models in backend/app/schemas/domain.py: {missing}"
