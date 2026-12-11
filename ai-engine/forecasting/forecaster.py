"""Heat demand forecasting implementation (owned by Member 3)."""

from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID, uuid4

import numpy as np

from contracts import FactoryData, ForecastPointData, ForecastResultData, HeatDemandData


def forecast_heat_demand(
    factory: FactoryData,
    demands: list[HeatDemandData],
    horizon_hours: int,
    historical_series: list[dict[str, Any]] | None = None,
    demand_id: UUID | None = None,
) -> ForecastResultData:
    """Forecast factory thermal demand for 1..168 hours ahead."""
    if not (1 <= horizon_hours <= 168):
        raise ValueError(f"horizon_hours must be between 1 and 168, got {horizon_hours}")

    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    target_demands = [
        d for d in demands
        if d.is_active and d.factory_id == factory.id and (demand_id is None or d.id == demand_id)
    ]

    base_power_kw = sum(d.required_power_kw for d in target_demands) * factory.capacity_factor
    if target_demands:
        weighted_temp = sum(d.required_temperature_c * d.required_power_kw for d in target_demands)
        total_req = sum(d.required_power_kw for d in target_demands)
        avg_temp_c = weighted_temp / total_req if total_req > 0 else target_demands[0].required_temperature_c
    else:
        avg_temp_c = 80.0

    points: list[ForecastPointData] = []
    model_name = "diurnal_schedule_baseline"

    if historical_series and len(historical_series) >= 6:
        # Train a lightweight Ridge regression on cyclical hour-of-day features + linear trend
        model_name = "sklearn_ridge_cyclical"
        y_vals = np.array([max(0.0, float(row.get("demand_kw", base_power_kw))) for row in historical_series], dtype=float)
        n = len(y_vals)
        hours = np.array([float(row.get("hour", i % 24)) for i, row in enumerate(historical_series)], dtype=float)
        X_train = np.column_stack([
            np.sin(2.0 * math.pi * hours / 24.0),
            np.cos(2.0 * math.pi * hours / 24.0),
            np.arange(n, dtype=float) / max(n, 1),
            np.ones(n, dtype=float),
        ])
        try:
            from sklearn.linear_model import Ridge

            reg = Ridge(alpha=1.0, fit_intercept=False)
            reg.fit(X_train, y_vals)
            predict_fn = lambda X: reg.predict(X)
        except ImportError:
            # Closed-form Ridge fallback if sklearn DLLs are unavailable
            alpha = 1.0
            weights = np.linalg.solve(
                X_train.T @ X_train + alpha * np.eye(X_train.shape[1]),
                X_train.T @ y_vals,
            )
            predict_fn = lambda X: X @ weights

        residuals = y_vals - predict_fn(X_train)
        std_err = float(np.std(residuals)) if len(residuals) > 1 else 0.1 * float(np.mean(y_vals))
        margin = max(1.96 * std_err, 0.05 * float(np.mean(y_vals)))

        for h in range(1, horizon_hours + 1):
            ts = now + timedelta(hours=h)
            hour_of_day = ts.hour
            X_pred = np.array([[
                math.sin(2.0 * math.pi * hour_of_day / 24.0),
                math.cos(2.0 * math.pi * hour_of_day / 24.0),
                (n + h) / max(n, 1),
                1.0,
            ]])
            pred = max(0.0, float(predict_fn(X_pred)[0]))
            lower = max(0.0, pred - margin)
            upper = max(pred, pred + margin)
            points.append(
                ForecastPointData(
                    timestamp=ts,
                    hour_offset=h,
                    predicted_demand_kw=round(pred, 3),
                    lower_bound_kw=round(lower, 3),
                    upper_bound_kw=round(upper, 3),
                    predicted_temp_c=round(avg_temp_c, 2),
                )
            )
    else:
        for h in range(1, horizon_hours + 1):
            ts = now + timedelta(hours=h)
            hour_of_day = ts.hour
            # Industrial shift modulation: higher during daytime/peak shifts
            diurnal_factor = 0.90 + 0.15 * math.sin(2.0 * math.pi * (hour_of_day - 6) / 24.0)
            pred = max(0.0, base_power_kw * diurnal_factor)
            lower = max(0.0, pred * 0.85)
            upper = max(pred, pred * 1.15)
            points.append(
                ForecastPointData(
                    timestamp=ts,
                    hour_offset=h,
                    predicted_demand_kw=round(pred, 3),
                    lower_bound_kw=round(lower, 3),
                    upper_bound_kw=round(upper, 3),
                    predicted_temp_c=round(avg_temp_c, 2),
                )
            )

    total_energy_kwh = round(sum(p.predicted_demand_kw for p in points), 3)
    return ForecastResultData(
        forecast_id=uuid4(),
        factory_id=factory.id,
        demand_id=demand_id,
        horizon_hours=horizon_hours,
        generated_at=now,
        model_name=model_name,
        points=points,
        total_predicted_energy_kwh=total_energy_kwh,
        confidence_level_pct=95.0,
    )
