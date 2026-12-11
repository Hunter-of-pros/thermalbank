"""Backend & Simulation Engine integration tests (Phase 6)."""

from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd
import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = BACKEND_DIR.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.services.ai_integration import (  # noqa: E402
    build_simulation_engine_input,
    run_backend_ai_and_simulation,
)

DATA_DIR = REPO_ROOT / "thermalbank_synthetic_data" / "data"


@pytest.fixture(scope="module")
def synthetic_factories() -> pd.DataFrame:
    return pd.read_csv(DATA_DIR / "factory_scenarios.csv")


@pytest.fixture(scope="module")
def synthetic_hourly() -> pd.DataFrame:
    return pd.read_csv(DATA_DIR / "hourly_industrial_data.csv")


def test_1_valid_factory_data_and_3_ai_pipeline_invocation(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    res = run_backend_ai_and_simulation(synthetic_factories, synthetic_hourly, target_timestamp="2026-01-01 10:00:00")
    assert res.ai_result.input_validation_status == "VALID"
    assert res.ai_result.optimization_result.summary.total_allocated_heat_kw > 0


def test_2_invalid_factory_data_raises(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    bad_f = synthetic_factories.copy()
    bad_f.loc[0, "available_thermal_power_kw"] = -100.0
    with pytest.raises(ValueError, match="Negative"):
        run_backend_ai_and_simulation(bad_f, synthetic_hourly)


def test_4_successful_simulation_invocation(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    def mock_sim(sim_input):
        return {"simulation_id": str(sim_input.simulation_id), "status": "completed", "is_balanced": True}

    res = run_backend_ai_and_simulation(
        synthetic_factories,
        synthetic_hourly,
        target_timestamp="2026-01-01 10:00:00",
        simulation_runner=mock_sim,
    )
    assert res.simulation_status == "SIMULATION_VALIDATED"
    assert res.simulation_result["is_balanced"] is True


def test_5_simulation_validation_failure_and_11_sim_error(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    def failing_sim(sim_input):
        raise RuntimeError("Energy balance residual exceeded 1e-3 kWh")

    res = run_backend_ai_and_simulation(
        synthetic_factories,
        synthetic_hourly,
        target_timestamp="2026-01-01 10:00:00",
        simulation_runner=failing_sim,
    )
    assert res.simulation_status == "SIMULATION_FAILED"
    assert res.simulation_result is None
    assert "Energy balance" in (res.error_message or "")


def test_6_missing_simulation_parameters_and_real_sim_validated(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    res = run_backend_ai_and_simulation(synthetic_factories, synthetic_hourly, target_timestamp="2026-01-01 10:00:00")
    assert res.simulation_status == "SIMULATION_VALIDATED"
    assert res.simulation_result.energy_balance.is_balanced is True
    assert len(res.ai_result.missing_physical_parameters) > 0


def test_7_synthetic_provenance_preservation(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    res = run_backend_ai_and_simulation(synthetic_factories, synthetic_hourly, target_timestamp="2026-01-01 10:00:00")
    assert res.data_classification == "SYNTHETIC_NOT_MEASURED"
    assert res.data_source == "THERMALBANK_SYNTHETIC_GENERATOR"


def test_8_multiple_factories_and_9_multiple_timestamps(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    r1 = run_backend_ai_and_simulation(synthetic_factories, synthetic_hourly, target_timestamp="2026-01-01 10:00:00")
    r2 = run_backend_ai_and_simulation(synthetic_factories, synthetic_hourly, target_timestamp="2026-01-01 11:00:00")
    assert len(r1.simulation_input.factories) == 12
    assert r1.ai_result.target_timestamp != r2.ai_result.target_timestamp


def test_10_ai_pipeline_failure_propagates(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    bad_f = synthetic_factories.drop(columns=["heat_demand_kw"])
    with pytest.raises(ValueError, match="Missing required factory columns"):
        run_backend_ai_and_simulation(bad_f, synthetic_hourly)


def test_12_distinction_between_recommended_and_validated(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    res = run_backend_ai_and_simulation(synthetic_factories, synthetic_hourly, target_timestamp="2026-01-01 10:00:00")
    assert res.ai_result.simulation_validation_status == "NOT_VALIDATED_REQUIRES_SIMULATION_ENGINE"
    assert res.simulation_status == "SIMULATION_VALIDATED"


def test_13_existing_api_contract_compatibility_and_14_e2e_workflow(synthetic_factories: pd.DataFrame, synthetic_hourly: pd.DataFrame) -> None:
    res = run_backend_ai_and_simulation(synthetic_factories, synthetic_hourly, target_timestamp="2026-01-01 10:00:00")
    sim_in = build_simulation_engine_input(synthetic_factories, res.ai_result)
    assert sim_in.settings.optimization_mode == "ai_assisted"
    assert sim_in.ai_allocations is not None
    assert len(sim_in.ai_allocations) == len(res.ai_result.optimization_result.allocations)
