"""Phase 3: Thermal Energy Storage (TES) and Organic Rankine Cycle (ORC) Intelligence.

Identifies TES and ORC opportunities from remaining unused surplus after Phase 2
direct heat reuse, without inventing physical efficiencies, losses, or electrical
outputs. All physical validation belongs to `simulation-engine`.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Literal

import pandas as pd

from optimization.phase2_optimizer import Phase2OptimizationResult

TESStatus = Literal[
    "TES_RECOMMENDED",
    "TES_NOT_SUITABLE",
    "TES_REQUIRES_SIMULATION",
    "TES_INSUFFICIENT_DATA",
]

ORCStatus = Literal[
    "ORC_CANDIDATE",
    "ORC_NOT_SUITABLE",
    "ORC_REQUIRES_SIMULATION",
    "ORC_INSUFFICIENT_DATA",
]


@dataclass(frozen=True)
class Phase3RecommendationRecord:
    factory_id: str
    timestamp: str
    recommendation_type: Literal["TES", "ORC"]
    available_surplus_kw: float
    storage_capacity_kwh_th: float
    source_temperature_c: float
    intended_use: str
    recommendation_status: str
    priority: int
    explanation: str
    missing_parameters: tuple[str, ...]
    simulation_validation_required: bool
    data_classification: str


@dataclass(frozen=True)
class Phase3Summary:
    total_tes_candidates: int
    total_orc_candidates: int
    tes_requires_simulation: int
    orc_requires_simulation: int
    total_remaining_surplus_kw: float


@dataclass(frozen=True)
class Phase3Result:
    recommendations: list[Phase3RecommendationRecord]
    summary: Phase3Summary


def evaluate_tes_and_orc_opportunities(
    factories_df: pd.DataFrame,
    hourly_df: pd.DataFrame,
    phase2_result: Phase2OptimizationResult | None = None,
    orc_min_temp_c: float = 150.0,
    min_surplus_kw: float = 50.0,
    min_temp_approach_c: float = 10.0,
    storage_physics: dict[str, Any] | None = None,
    orc_physics: dict[str, Any] | None = None,
    timestamp: str | None = None,
    compatible_consumers_by_supplier: dict[str, list[str]] | None = None,
) -> Phase3Result:
    """Evaluate TES and ORC opportunities without double-counting Phase 2 allocations."""
    if factories_df.isna().any().any() or hourly_df.isna().any().any():
        raise ValueError("Missing (NaN) values detected in input data; do not silently fill.")

    for col in ["source_temperature_c", "available_thermal_power_kw", "heat_demand_kw", "required_temperature_c"]:
        if (factories_df[col] < 0).any() or (hourly_df[col] < 0).any():
            raise ValueError(f"Negative values detected in {col}.")

    # Determine allocated power per (factory_id, timestamp) from Phase 2
    allocated_map: dict[tuple[str, str], float] = {}
    if phase2_result is not None:
        for a in phase2_result.allocations:
            key = (a.supplier_factory_id, a.timestamp)
            allocated_map[key] = allocated_map.get(key, 0.0) + a.allocated_thermal_power_kw

    target_ts = timestamp if timestamp is not None else str(hourly_df["timestamp"].iloc[0])
    ts_df = hourly_df[hourly_df["timestamp"] == target_ts]
    if ts_df.empty:
        raise ValueError(f"No hourly records found for timestamp={target_ts}")

    # Check future demand per factory across remaining timestamps
    future_df = hourly_df[hourly_df["timestamp"] > target_ts]
    future_deficit_by_fac: dict[str, float] = {}
    for fid, grp in future_df.groupby("factory_id"):
        op = grp[grp["operating_status"] == "OPERATING"]
        deficits = (op["heat_demand_kw"] - op["available_thermal_power_kw"]).clip(lower=0.0)
        future_deficit_by_fac[str(fid)] = float(deficits.sum())

    fac_meta = factories_df.set_index("factory_id").to_dict(orient="index")
    ts_meta = ts_df.set_index("factory_id").to_dict(orient="index")

    recommendations: list[Phase3RecommendationRecord] = []
    tes_count = 0
    orc_count = 0
    tes_sim_count = 0
    orc_sim_count = 0
    total_rem_surplus = 0.0

    required_tes_physics = ("storage_efficiency", "max_charge_kw", "max_discharge_kw", "standby_loss_pct_per_hr")
    required_orc_physics = ("orc_efficiency", "working_fluid", "condenser_temp_c")
    missing_tes = tuple(k for k in required_tes_physics if not storage_physics or k not in storage_physics)
    missing_orc = tuple(k for k in required_orc_physics if not orc_physics or k not in orc_physics)

    for fid, f_row in fac_meta.items():
        h_row = ts_meta.get(fid)
        if h_row is None:
            continue

        is_operating = (
            h_row["operating_status"] == "OPERATING"
            and h_row["maintenance_status"] != "SCHEDULED_MAINTENANCE"
        )
        raw_surplus = max(0.0, float(h_row["available_thermal_power_kw"]) - float(h_row["heat_demand_kw"])) if is_operating else 0.0
        direct_used = allocated_map.get((fid, target_ts), 0.0)
        remaining_surplus = round(max(0.0, raw_surplus - direct_used), 2)
        total_rem_surplus += remaining_surplus

        src_temp = float(h_row["source_temperature_c"])
        req_temp = float(h_row["required_temperature_c"])
        storage_avail = bool(f_row.get("storage_available", False))
        storage_cap = float(f_row.get("storage_capacity_kwh_th", 0.0))
        orc_flag = bool(f_row.get("orc_candidate", False))
        data_class = str(f_row.get("data_classification", "SYNTHETIC_NOT_MEASURED"))

        # 1. Evaluate TES (Priority 2 after Direct Reuse)
        tes_earmarked_kw = 0.0
        if not is_operating or remaining_surplus < min_surplus_kw:
            tes_status: TESStatus = "TES_NOT_SUITABLE"
            tes_expl = "Insufficient remaining surplus or factory not operating."
            tes_sim_req = False
            tes_missing: tuple[str, ...] = ()
        elif not storage_avail or storage_cap <= 0.0:
            tes_status = "TES_NOT_SUITABLE"
            tes_expl = "No thermal storage capacity available at factory."
            tes_sim_req = False
            tes_missing = ()
        elif (src_temp - min_temp_approach_c) < req_temp:
            tes_status = "TES_NOT_SUITABLE"
            tes_expl = f"Source temperature {src_temp}C cannot meet required {req_temp}C after {min_temp_approach_c}C approach."
            tes_sim_req = False
            tes_missing = ()
        elif future_deficit_by_fac.get(fid, 0.0) <= 0.0 and sum(
            future_deficit_by_fac.get(c_id, 0.0)
            for c_id in (compatible_consumers_by_supplier or {}).get(fid, [])
        ) <= 0.0:
            tes_status = "TES_NOT_SUITABLE"
            tes_expl = "No future internal or compatible external heat deficit detected to discharge stored heat."
            tes_sim_req = False
            tes_missing = ()
        else:
            tes_earmarked_kw = min(remaining_surplus, storage_cap)
            if missing_tes:
                tes_status = "TES_REQUIRES_SIMULATION"
                tes_sim_req = True
                tes_sim_count += 1
                tes_missing = missing_tes
                tes_expl = f"Preliminary TES opportunity ({tes_earmarked_kw} kW) requires simulation-engine validation."
            else:
                tes_status = "TES_RECOMMENDED"
                tes_sim_req = False
                tes_missing = ()
                tes_expl = f"TES recommended for {tes_earmarked_kw} kW into {storage_cap} kWh_th capacity."
            tes_count += 1

        recommendations.append(
            Phase3RecommendationRecord(
                factory_id=fid,
                timestamp=target_ts,
                recommendation_type="TES",
                available_surplus_kw=remaining_surplus,
                storage_capacity_kwh_th=storage_cap,
                source_temperature_c=src_temp,
                intended_use="Thermal Energy Storage for future demand",
                recommendation_status=tes_status,
                priority=2 if tes_status in ("TES_RECOMMENDED", "TES_REQUIRES_SIMULATION") else 4,
                explanation=tes_expl,
                missing_parameters=tes_missing,
                simulation_validation_required=tes_sim_req,
                data_classification=data_class,
            )
        )

        # 2. Evaluate ORC on surplus NOT earmarked for TES (Priority 3, no double-counting)
        orc_surplus = round(max(0.0, remaining_surplus - tes_earmarked_kw), 2)
        if not is_operating or orc_surplus < min_surplus_kw:
            orc_status: ORCStatus = "ORC_NOT_SUITABLE"
            orc_expl = "Insufficient remaining surplus after direct reuse and TES."
            orc_sim_req = False
            orc_missing: tuple[str, ...] = ()
        elif not orc_flag or src_temp < orc_min_temp_c:
            orc_status = "ORC_NOT_SUITABLE"
            orc_expl = f"Source temperature {src_temp}C below ORC threshold {orc_min_temp_c}C or not an ORC candidate."
            orc_sim_req = False
            orc_missing = ()
        else:
            if missing_orc:
                orc_status = "ORC_REQUIRES_SIMULATION"
                orc_sim_req = True
                orc_sim_count += 1
                orc_missing = missing_orc
                orc_expl = f"ORC candidate ({orc_surplus} kW at {src_temp}C) requires simulation-engine validation."
            else:
                orc_status = "ORC_CANDIDATE"
                orc_sim_req = False
                orc_missing = ()
                orc_expl = f"ORC candidate for {orc_surplus} kW at {src_temp}C."
            orc_count += 1

        recommendations.append(
            Phase3RecommendationRecord(
                factory_id=fid,
                timestamp=target_ts,
                recommendation_type="ORC",
                available_surplus_kw=orc_surplus,
                storage_capacity_kwh_th=storage_cap,
                source_temperature_c=src_temp,
                intended_use="Organic Rankine Cycle electricity generation",
                recommendation_status=orc_status,
                priority=3 if orc_status in ("ORC_CANDIDATE", "ORC_REQUIRES_SIMULATION") else 4,
                explanation=orc_expl,
                missing_parameters=orc_missing,
                simulation_validation_required=orc_sim_req,
                data_classification=data_class,
            )
        )

    recommendations.sort(key=lambda r: (r.priority, -r.available_surplus_kw, r.factory_id))
    summary = Phase3Summary(
        total_tes_candidates=tes_count,
        total_orc_candidates=orc_count,
        tes_requires_simulation=tes_sim_count,
        orc_requires_simulation=orc_sim_count,
        total_remaining_surplus_kw=round(total_rem_surplus, 2),
    )
    return Phase3Result(recommendations=recommendations, summary=summary)
