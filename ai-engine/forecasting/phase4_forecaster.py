"""Phase 4: Industrial Heat Demand Forecasting.

Implements deterministic, time-ordered heat demand forecasting with baseline
models (persistence, moving_average, seasonal_naive) and RandomForestRegressor,
without data leakage or fabricated external features.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import timedelta
from typing import Literal

import numpy as np
import pandas as pd

ModelName = Literal["persistence", "moving_average", "seasonal_naive", "ridge_regression"]
MODEL_VERSION = "1.0.0-phase4"


@dataclass(frozen=True)
class ForecastPointRecord:
    factory_id: str
    forecast_timestamp: str
    forecast_horizon: int
    predicted_heat_demand_kw: float
    model_name: str
    model_version: str
    data_classification: str
    explanation: str


@dataclass(frozen=True)
class EvaluationMetrics:
    model_name: str
    mae: float
    rmse: float
    smape: float
    mape_nonzero: float | None
    n_test: int


def prepare_factory_series(hourly_df: pd.DataFrame, factory_id: str) -> pd.DataFrame:
    """Filter, validate, and sort hourly observations for a single factory."""
    sub = hourly_df[hourly_df["factory_id"] == factory_id].copy()
    if sub.empty:
        raise ValueError(f"No historical data found for factory_id={factory_id}")

    required = {"timestamp", "factory_id", "heat_demand_kw", "operating_status", "maintenance_status", "data_classification"}
    missing = sorted(required - set(sub.columns))
    if missing:
        raise ValueError(f"Missing required columns: {missing}")

    if sub[list(required)].isna().any().any():
        raise ValueError("Missing (NaN) values detected in historical series; do not silently fill.")

    if (sub["heat_demand_kw"] < 0).any():
        raise ValueError("Negative heat_demand_kw detected.")

    sub["ts_dt"] = pd.to_datetime(sub["timestamp"])
    if sub["ts_dt"].duplicated().any():
        raise ValueError(f"Duplicate timestamps detected for factory_id={factory_id}")

    sub = sub.sort_values("ts_dt").reset_index(drop=True)
    sub["hour_of_day"] = sub["ts_dt"].dt.hour
    sub["day_of_week"] = sub["ts_dt"].dt.dayofweek
    sub["is_operating"] = (
        (sub["operating_status"] == "OPERATING") & (sub["maintenance_status"] != "SCHEDULED_MAINTENANCE")
    ).astype(int)
    return sub


def compute_metrics(y_true: np.ndarray, y_pred: np.ndarray, model_name: str) -> EvaluationMetrics:
    """Compute MAE, RMSE, sMAPE, and nonzero-only MAPE."""
    err = y_true - y_pred
    mae = float(np.mean(np.abs(err)))
    rmse = float(np.sqrt(np.mean(err ** 2)))
    denom = np.abs(y_true) + np.abs(y_pred)
    ratio = np.divide(200.0 * np.abs(err), denom, out=np.zeros_like(err, dtype=float), where=denom > 0)
    smape = float(np.mean(ratio))
    nz = y_true > 0
    mape_nz = float(np.mean(np.abs(err[nz] / y_true[nz])) * 100.0) if np.any(nz) else None
    return EvaluationMetrics(
        model_name=model_name,
        mae=round(mae, 4),
        rmse=round(rmse, 4),
        smape=round(smape, 4),
        mape_nonzero=round(mape_nz, 4) if mape_nz is not None else None,
        n_test=len(y_true),
    )


def evaluate_models_time_ordered(
    series_df: pd.DataFrame,
    train_ratio: float = 0.8,
) -> dict[str, EvaluationMetrics]:
    """Evaluate persistence, moving_average, seasonal_naive, and random_forest chronologically."""
    n = len(series_df)
    split = int(n * train_ratio)
    if split < 24 or (n - split) < 1:
        raise ValueError("Insufficient observations for time-ordered train/test split.")

    y = series_df["heat_demand_kw"].to_numpy(dtype=float)
    y_test = y[split:]

    results: dict[str, EvaluationMetrics] = {}

    # 1. Persistence: y_hat[t] = y[t-1]
    pers_pred = y[split - 1 : n - 1]
    results["persistence"] = compute_metrics(y_test, pers_pred, "persistence")

    # 2. Moving average (24h causal window)
    ma_pred = np.array([float(np.mean(y[t - 24 : t])) for t in range(split, n)], dtype=float)
    results["moving_average"] = compute_metrics(y_test, ma_pred, "moving_average")

    # 3. Seasonal naive (24h lag)
    sn_pred = y[split - 24 : n - 24]
    results["seasonal_naive"] = compute_metrics(y_test, sn_pred, "seasonal_naive")

    # 4. Ridge Regression (pure NumPy, causal lag + calendar features)
    df_feat = series_df.copy()
    df_feat["lag_1h"] = df_feat["heat_demand_kw"].shift(1)
    df_feat["lag_24h"] = df_feat["heat_demand_kw"].shift(24)
    feat_cols = ["hour_of_day", "day_of_week", "is_operating", "lag_1h", "lag_24h"]

    train_slice = df_feat.iloc[24:split]
    test_slice = df_feat.iloc[split:n]

    x_tr = np.column_stack([np.ones(len(train_slice)), train_slice[feat_cols].to_numpy(dtype=float)])
    y_tr = train_slice["heat_demand_kw"].to_numpy(dtype=float)
    reg = 1e-2 * np.eye(x_tr.shape[1])
    reg[0, 0] = 0.0
    beta = np.linalg.solve(x_tr.T @ x_tr + reg, x_tr.T @ y_tr)

    x_te = np.column_stack([np.ones(len(test_slice)), test_slice[feat_cols].to_numpy(dtype=float)])
    ridge_pred = np.clip(x_te @ beta, 0.0, None)
    results["ridge_regression"] = compute_metrics(y_test, ridge_pred, "ridge_regression")

    return results


def forecast_factory_demand(
    hourly_df: pd.DataFrame,
    factory_id: str,
    horizon_hours: int = 24,
    model_name: ModelName = "seasonal_naive",
    maintenance_hours: set[int] | None = None,
) -> list[ForecastPointRecord]:
    """Generate deterministic multi-step forecasts for a single factory."""
    if not (1 <= horizon_hours <= 168):
        raise ValueError("horizon_hours must be between 1 and 168.")

    series_df = prepare_factory_series(hourly_df, factory_id)
    y = series_df["heat_demand_kw"].to_numpy(dtype=float)
    last_ts = series_df["ts_dt"].iloc[-1]
    data_class = str(series_df["data_classification"].iloc[0])

    beta_vec = None
    if model_name == "ridge_regression":
        if len(series_df) < 30:
            raise ValueError("At least 30 hourly observations required for ridge_regression.")
        df_feat = series_df.copy()
        df_feat["lag_1h"] = df_feat["heat_demand_kw"].shift(1)
        df_feat["lag_24h"] = df_feat["heat_demand_kw"].shift(24)
        df_feat = df_feat.iloc[24:]
        feat_cols = ["hour_of_day", "day_of_week", "is_operating", "lag_1h", "lag_24h"]
        x_tr = np.column_stack([np.ones(len(df_feat)), df_feat[feat_cols].to_numpy(dtype=float)])
        y_tr = df_feat["heat_demand_kw"].to_numpy(dtype=float)
        reg = 1e-2 * np.eye(x_tr.shape[1])
        reg[0, 0] = 0.0
        beta_vec = np.linalg.solve(x_tr.T @ x_tr + reg, x_tr.T @ y_tr)

    history = list(y)
    forecasts: list[ForecastPointRecord] = []

    for h in range(1, horizon_hours + 1):
        fut_ts = last_ts + timedelta(hours=h)
        is_maint = maintenance_hours is not None and fut_ts.hour in maintenance_hours

        if is_maint:
            pred = 0.0
            expl = f"Scheduled maintenance window at {fut_ts}; demand forecasted as 0.0 kW."
        elif model_name == "persistence":
            pred = float(history[-1])
            expl = "Persistence forecast from last observed demand."
        elif model_name == "moving_average":
            window = history[-24:] if len(history) >= 24 else history
            pred = float(np.mean(window))
            expl = f"Causal {len(window)}h moving-average forecast."
        elif model_name == "seasonal_naive":
            pred = float(history[-24]) if len(history) >= 24 else float(history[-1])
            expl = "24h seasonal-naive forecast."
        elif model_name == "ridge_regression" and beta_vec is not None:
            lag_1 = history[-1]
            lag_24 = history[-24] if len(history) >= 24 else history[-1]
            x_row = np.array([1.0, float(fut_ts.hour), float(fut_ts.dayofweek), 1.0, lag_1, lag_24], dtype=float)
            pred = float(max(0.0, x_row @ beta_vec))
            expl = "Ridge regression forecast using causal lag and calendar features."
        else:
            raise ValueError(f"Unsupported model_name={model_name}")

        pred = round(max(0.0, pred), 2)
        history.append(pred)
        forecasts.append(
            ForecastPointRecord(
                factory_id=factory_id,
                forecast_timestamp=fut_ts.strftime("%Y-%m-%d %H:%M:%S"),
                forecast_horizon=h,
                predicted_heat_demand_kw=pred,
                model_name=model_name,
                model_version=MODEL_VERSION,
                data_classification=data_class,
                explanation=expl,
            )
        )

    return forecasts
