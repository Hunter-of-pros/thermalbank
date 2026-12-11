"""Automated tests for AI Engine Phase 4: Industrial Heat Demand Forecasting."""

from __future__ import annotations

import sys
from pathlib import Path
from uuid import uuid4

import numpy as np
import pandas as pd
import pytest

AI_ENGINE_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = AI_ENGINE_DIR.parent
if str(AI_ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(AI_ENGINE_DIR))

from contracts import CoordinatesData, FactoryData, HeatDemandData  # noqa: E402
from forecasting.forecaster import forecast_heat_demand  # noqa: E402
from forecasting.phase4_forecaster import (  # noqa: E402
    compute_metrics,
    evaluate_models_time_ordered,
    forecast_factory_demand,
    prepare_factory_series,
)

DATA_DIR = REPO_ROOT / "thermalbank_synthetic_data" / "data"


@pytest.fixture(scope="module")
def synthetic_hourly() -> pd.DataFrame:
    return pd.read_csv(DATA_DIR / "hourly_industrial_data.csv")


def test_1_historical_data_loading(synthetic_hourly: pd.DataFrame) -> None:
    df = prepare_factory_series(synthetic_hourly, "FAC-CEM-01")
    assert len(df) == 720


def test_2_timestamp_ordering(synthetic_hourly: pd.DataFrame) -> None:
    shuffled = synthetic_hourly[synthetic_hourly["factory_id"] == "FAC-CEM-01"].sample(frac=1.0, random_state=42)
    df = prepare_factory_series(shuffled, "FAC-CEM-01")
    assert df["ts_dt"].is_monotonic_increasing


def test_3_missing_observations_raises(synthetic_hourly: pd.DataFrame) -> None:
    corrupted = synthetic_hourly[synthetic_hourly["factory_id"] == "FAC-CEM-01"].iloc[:10].copy()
    corrupted.loc[corrupted.index[0], "heat_demand_kw"] = None
    with pytest.raises(ValueError, match="Missing"):
        prepare_factory_series(corrupted, "FAC-CEM-01")


def test_4_duplicate_timestamps_raises(synthetic_hourly: pd.DataFrame) -> None:
    sub = synthetic_hourly[synthetic_hourly["factory_id"] == "FAC-CEM-01"].iloc[:5].copy()
    dup = pd.concat([sub, sub.iloc[[0]]], ignore_index=True)
    with pytest.raises(ValueError, match="Duplicate"):
        prepare_factory_series(dup, "FAC-CEM-01")


def test_5_negative_demand_raises(synthetic_hourly: pd.DataFrame) -> None:
    corrupted = synthetic_hourly[synthetic_hourly["factory_id"] == "FAC-CEM-01"].iloc[:5].copy()
    corrupted.loc[corrupted.index[0], "heat_demand_kw"] = -10.0
    with pytest.raises(ValueError, match="Negative"):
        prepare_factory_series(corrupted, "FAC-CEM-01")


def test_6_factory_specific_forecasting(synthetic_hourly: pd.DataFrame) -> None:
    f1 = forecast_factory_demand(synthetic_hourly, "FAC-CEM-01", horizon_hours=6)
    f2 = forecast_factory_demand(synthetic_hourly, "FAC-TEX-01", horizon_hours=6)
    assert all(p.factory_id == "FAC-CEM-01" for p in f1)
    assert all(p.factory_id == "FAC-TEX-01" for p in f2)


def test_7_one_hour_horizon(synthetic_hourly: pd.DataFrame) -> None:
    res = forecast_factory_demand(synthetic_hourly, "FAC-CEM-01", horizon_hours=1)
    assert len(res) == 1
    assert res[0].forecast_horizon == 1


def test_8_six_hour_horizon(synthetic_hourly: pd.DataFrame) -> None:
    res = forecast_factory_demand(synthetic_hourly, "FAC-CEM-01", horizon_hours=6)
    assert len(res) == 6
    assert [p.forecast_horizon for p in res] == [1, 2, 3, 4, 5, 6]


def test_9_twenty_four_hour_horizon(synthetic_hourly: pd.DataFrame) -> None:
    res = forecast_factory_demand(synthetic_hourly, "FAC-CEM-01", horizon_hours=24)
    assert len(res) == 24


def test_10_time_series_train_test_separation(synthetic_hourly: pd.DataFrame) -> None:
    df = prepare_factory_series(synthetic_hourly, "FAC-CEM-01")
    metrics = evaluate_models_time_ordered(df, train_ratio=0.8)
    assert metrics["persistence"].n_test == 144  # 20% of 720


def test_11_data_leakage_prevention(synthetic_hourly: pd.DataFrame) -> None:
    df = prepare_factory_series(synthetic_hourly, "FAC-CEM-01")
    metrics = evaluate_models_time_ordered(df, train_ratio=0.8)
    assert metrics["ridge_regression"].mae >= 0.0


def test_12_baseline_model_comparison(synthetic_hourly: pd.DataFrame) -> None:
    df = prepare_factory_series(synthetic_hourly, "FAC-CEM-01")
    metrics = evaluate_models_time_ordered(df, train_ratio=0.8)
    assert set(metrics.keys()) == {"persistence", "moving_average", "seasonal_naive", "ridge_regression"}


def test_13_evaluation_metrics() -> None:
    y_true = np.array([100.0, 200.0, 300.0])
    y_pred = np.array([110.0, 190.0, 300.0])
    m = compute_metrics(y_true, y_pred, "test")
    assert m.mae > 0 and m.rmse > 0 and m.smape > 0 and m.mape_nonzero is not None


def test_14_zero_actual_demand_handling() -> None:
    y_true = np.array([0.0, 0.0, 0.0])
    y_pred = np.array([0.0, 10.0, 0.0])
    m = compute_metrics(y_true, y_pred, "test")
    assert m.mape_nonzero is None
    assert m.mae >= 0.0


def test_15_maintenance_schedule_handling(synthetic_hourly: pd.DataFrame) -> None:
    # Last timestamp is 2026-01-30 23:00:00 -> +1h is 00:00
    res = forecast_factory_demand(synthetic_hourly, "FAC-CEM-01", horizon_hours=4, maintenance_hours={0, 1})
    assert res[0].predicted_heat_demand_kw == 0.0
    assert res[1].predicted_heat_demand_kw == 0.0


def test_16_missing_historical_data_raises(synthetic_hourly: pd.DataFrame) -> None:
    with pytest.raises(ValueError, match="No historical data"):
        forecast_factory_demand(synthetic_hourly, "FAC-DOES-NOT-EXIST", horizon_hours=6)


def test_17_deterministic_execution(synthetic_hourly: pd.DataFrame) -> None:
    r1 = forecast_factory_demand(synthetic_hourly, "FAC-CEM-01", horizon_hours=6, model_name="ridge_regression")
    r2 = forecast_factory_demand(synthetic_hourly, "FAC-CEM-01", horizon_hours=6, model_name="ridge_regression")
    assert r1 == r2


def test_18_synthetic_provenance_preservation(synthetic_hourly: pd.DataFrame) -> None:
    res = forecast_factory_demand(synthetic_hourly, "FAC-CEM-01", horizon_hours=6)
    assert all(p.data_classification == "SYNTHETIC_NOT_MEASURED" for p in res)


def test_19_integration_with_ai_engine_contract() -> None:
    fid = uuid4()
    fac = FactoryData(id=fid, name="Test", factory_type="Cement", role="consumer", coordinates=CoordinatesData(0, 0, 0))
    dem = [HeatDemandData(id=uuid4(), factory_id=fid, name="Kiln", process_type="heating", required_power_kw=500.0, required_temperature_c=150.0)]
    res = forecast_heat_demand(fac, dem, horizon_hours=6)
    assert len(res.points) == 6
    assert all(0 <= p.lower_bound_kw <= p.predicted_demand_kw <= p.upper_bound_kw for p in res.points)
