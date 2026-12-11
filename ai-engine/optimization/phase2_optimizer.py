"""Phase 2: Multi-Factory Hourly Heat Allocation Optimization.

Uses Google OR-Tools (GLOP linear programming solver) to determine optimal
hourly waste heat allocations x[i, j, t] (kW) among Phase 1 COMPATIBLE
supplier-consumer pairs.

Mathematical Formulation (per timestamp t):
  Variables:
    x[i, j] >= 0   (thermal power in kW allocated from supplier i to consumer j)
  Objective:
    Maximize sum_{(i,j) in C_t} (1.0 - eps * (d_ij / max_d)) * x[i, j]
    where eps = 1e-4 is a small distance tie-breaker.
  Constraints:
    1. Supplier capacity: sum_j x[i, j] <= surplus(i, t)
    2. Consumer demand:   sum_i x[i, j] <= deficit(j, t)
    3. Compatibility:     (i, j) must be COMPATIBLE in Phase 1 screening
    4. Schedule:          both i and j must be OPERATING (not MAINTENANCE/IDLE) at t
    5. Non-negativity:    x[i, j] >= 0

NOTE: Physical validation (piping losses, heat exchanger efficiency, storage
dynamics) belongs exclusively to `simulation-engine`.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable

import numpy as np
import pandas as pd
from scipy.optimize import linprog

from matching.phase1_matcher import Phase1MatchRecord, screen_factory_heat_matches

REQUIRED_HOURLY_OPT_COLS = {
    "timestamp",
    "factory_id",
    "source_temperature_c",
    "available_thermal_power_kw",
    "heat_demand_kw",
    "required_temperature_c",
    "operating_status",
    "maintenance_status",
}


@dataclass(frozen=True)
class HourlyAllocationRecord:
    timestamp: str
    supplier_factory_id: str
    consumer_factory_id: str
    allocated_thermal_power_kw: float
    available_surplus_kw: float
    consumer_deficit_kw: float
    source_temperature_c: float
    required_temperature_c: float
    transfer_distance_km: float
    allocation_status: str
    optimization_objective: str
    unmet_demand_kw: float
    unused_surplus_kw: float
    explanation: str


@dataclass(frozen=True)
class OptimizationSummary:
    total_available_compatible_surplus_kw: float
    total_requested_compatible_heat_kw: float
    total_allocated_heat_kw: float
    total_unmet_demand_kw: float
    total_unused_surplus_kw: float
    active_connections_count: int


@dataclass(frozen=True)
class Phase2OptimizationResult:
    allocations: list[HourlyAllocationRecord]
    summary: OptimizationSummary


def optimize_hourly_heat_allocation(
    factories_df: pd.DataFrame,
    hourly_df: pd.DataFrame,
    phase1_matches: list[Phase1MatchRecord] | None = None,
    min_temp_approach_c: float = 10.0,
    max_distance_km: float = 35.0,
    objective: str = "maximize_heat_recovery",
    timestamps: Iterable[str] | None = None,
) -> Phase2OptimizationResult:
    """Solve deterministic hourly LP allocation for compatible factory pairs."""
    if not REQUIRED_HOURLY_OPT_COLS.issubset(hourly_df.columns):
        missing = sorted(REQUIRED_HOURLY_OPT_COLS - set(hourly_df.columns))
        raise ValueError(f"Missing required hourly columns: {missing}")

    if hourly_df[list(REQUIRED_HOURLY_OPT_COLS)].isna().any().any():
        raise ValueError("Missing (NaN) values detected in hourly_df; do not silently fill.")

    for col in ["source_temperature_c", "available_thermal_power_kw", "heat_demand_kw", "required_temperature_c"]:
        if (hourly_df[col] < 0).any():
            raise ValueError(f"Negative values detected in hourly_df[{col}].")

    if phase1_matches is None:
        phase1_matches = screen_factory_heat_matches(
            factories_df,
            hourly_df,
            min_temp_approach_c=min_temp_approach_c,
            max_distance_km=max_distance_km,
        )

    compatible_pairs = {
        (m.supplier_factory_id, m.consumer_factory_id): m
        for m in phase1_matches
        if m.compatibility_status == "COMPATIBLE"
    }

    if timestamps is not None:
        ts_set = set(timestamps)
        work_df = hourly_df[hourly_df["timestamp"].isin(ts_set)].copy()
    else:
        work_df = hourly_df.copy()

    allocations: list[HourlyAllocationRecord] = []
    total_avail_surplus = 0.0
    total_req_deficit = 0.0
    total_allocated = 0.0
    active_pairs: set[tuple[str, str]] = set()

    for ts, group in work_df.groupby("timestamp", sort=True):
        by_fac = group.set_index("factory_id").to_dict(orient="index")

        # Compute hourly surplus and deficit only for OPERATING factories
        surplus_t: dict[str, float] = {}
        deficit_t: dict[str, float] = {}
        for fid, row in by_fac.items():
            if row["operating_status"] != "OPERATING" or row["maintenance_status"] == "SCHEDULED_MAINTENANCE":
                surplus_t[fid] = 0.0
                deficit_t[fid] = 0.0
            else:
                avail = float(row["available_thermal_power_kw"])
                dem = float(row["heat_demand_kw"])
                surplus_t[fid] = max(0.0, avail - dem)
                deficit_t[fid] = max(0.0, dem - avail)

        # Active compatible edges at timestamp t
        edges = [
            (sup_id, con_id, meta)
            for (sup_id, con_id), meta in compatible_pairs.items()
            if surplus_t.get(sup_id, 0.0) > 0.0 and deficit_t.get(con_id, 0.0) > 0.0
        ]
        if not edges:
            continue

        active_sups = sorted({e[0] for e in edges})
        active_cons = sorted({e[1] for e in edges})

        total_avail_surplus += sum(surplus_t[s] for s in active_sups)
        total_req_deficit += sum(deficit_t[c] for c in active_cons)

        n_vars = len(edges)
        norm_d = max(max_distance_km, 1.0)
        # linprog minimizes c^T x, so negate weights to maximize
        c_vec = np.array([-(1.0 - 1e-4 * (meta.distance_km / norm_d)) for _, _, meta in edges], dtype=float)

        a_ub = []
        b_ub = []
        for sup_id in active_sups:
            row_vec = [1.0 if s == sup_id else 0.0 for s, _, _ in edges]
            a_ub.append(row_vec)
            b_ub.append(surplus_t[sup_id])
        for con_id in active_cons:
            row_vec = [1.0 if con == con_id else 0.0 for _, con, _ in edges]
            a_ub.append(row_vec)
            b_ub.append(deficit_t[con_id])

        res_lp = linprog(
            c=c_vec,
            A_ub=np.array(a_ub, dtype=float),
            b_ub=np.array(b_ub, dtype=float),
            bounds=(0.0, None),
            method="highs",
        )
        if not res_lp.success:
            raise RuntimeError(f"LP solver did not find optimal solution at {ts}: {res_lp.message}")

        sol_vals = [round(float(v), 4) for v in res_lp.x]
        sup_used = {s: 0.0 for s in active_sups}
        con_recv = {c: 0.0 for c in active_cons}
        for (s, c, _), val in zip(edges, sol_vals):
            sup_used[s] += val
            con_recv[c] += val

        for (sup_id, con_id, meta), val in zip(edges, sol_vals):
            if val <= 1e-6:
                continue
            total_allocated += val
            active_pairs.add((sup_id, con_id))
            unmet = round(max(0.0, deficit_t[con_id] - con_recv[con_id]), 4)
            unused = round(max(0.0, surplus_t[sup_id] - sup_used[sup_id]), 4)
            allocations.append(
                HourlyAllocationRecord(
                    timestamp=str(ts),
                    supplier_factory_id=sup_id,
                    consumer_factory_id=con_id,
                    allocated_thermal_power_kw=val,
                    available_surplus_kw=round(surplus_t[sup_id], 4),
                    consumer_deficit_kw=round(deficit_t[con_id], 4),
                    source_temperature_c=float(by_fac[sup_id]["source_temperature_c"]),
                    required_temperature_c=float(by_fac[con_id]["required_temperature_c"]),
                    transfer_distance_km=meta.distance_km,
                    allocation_status="ALLOCATED",
                    optimization_objective=objective,
                    unmet_demand_kw=unmet,
                    unused_surplus_kw=unused,
                    explanation=(
                        f"Allocated {val} kW from {sup_id} to {con_id} at {ts} "
                        f"(distance={meta.distance_km} km, tie-breaker applied)."
                    ),
                )
            )

    summary = OptimizationSummary(
        total_available_compatible_surplus_kw=round(total_avail_surplus, 2),
        total_requested_compatible_heat_kw=round(total_req_deficit, 2),
        total_allocated_heat_kw=round(total_allocated, 2),
        total_unmet_demand_kw=round(max(0.0, total_req_deficit - total_allocated), 2),
        total_unused_surplus_kw=round(max(0.0, total_avail_surplus - total_allocated), 2),
        active_connections_count=len(active_pairs),
    )
    return Phase2OptimizationResult(allocations=allocations, summary=summary)
