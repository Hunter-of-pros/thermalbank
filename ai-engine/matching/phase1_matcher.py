"""Phase 1: Intelligent Industrial Waste Heat Source and Demand Matching.

Screens supplier-consumer factory pairs using deterministic, explainable
engineering criteria:
  1. Heat availability (surplus vs. deficit, no double-counting)
  2. Temperature compatibility (with configurable minimum temperature approach)
  3. Operating schedule compatibility (from hourly operating records)
  4. Geographic compatibility (Haversine distance, preliminary screening only)
  5. Multi-factory competition & supply/demand caps

NOTE: Physical validation (piping losses, heat exchanger performance, storage
physics) belongs exclusively to `simulation-engine`.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Literal

import pandas as pd

MatchStatus = Literal[
    "COMPATIBLE",
    "INCOMPATIBLE_TEMPERATURE",
    "NO_HEAT_DEMAND",
    "NO_SURPLUS_HEAT",
    "INSUFFICIENT_HEAT",
    "NO_SCHEDULE_OVERLAP",
    "DISTANCE_LIMIT_EXCEEDED",
    "INSUFFICIENT_DATA",
]

REQUIRED_FACTORY_COLS = {
    "factory_id",
    "factory_name",
    "industry_type",
    "latitude",
    "longitude",
    "source_temperature_c",
    "available_thermal_power_kw",
    "heat_demand_kw",
    "required_temperature_c",
    "data_classification",
    "data_source",
}

REQUIRED_HOURLY_COLS = {
    "timestamp",
    "factory_id",
    "operating_status",
    "data_classification",
}


@dataclass(frozen=True)
class Phase1MatchRecord:
    supplier_factory_id: str
    supplier_factory_name: str
    supplier_industry: str
    consumer_factory_id: str
    consumer_factory_name: str
    consumer_industry: str
    supplier_surplus_kw: float
    consumer_deficit_kw: float
    allocatable_heat_kw: float
    source_temperature_c: float
    required_temperature_c: float
    operating_overlap_hours: int
    operating_overlap_pct: float
    distance_km: float
    compatibility_status: MatchStatus
    rejection_reasons: tuple[str, ...]
    match_explanation: str
    preliminary_note: str
    data_classification: str
    data_source: str


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance in kilometers between two lat/lon points."""
    r_km = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2.0) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2.0) ** 2
    return 2.0 * r_km * math.asin(math.sqrt(a))


def _compute_operating_overlap(
    hourly_df: pd.DataFrame,
    supplier_id: str,
    consumer_id: str,
) -> tuple[int, float]:
    """Return (overlapping_operating_hours, overlap_pct_of_consumer_operating_hours)."""
    sup = hourly_df[hourly_df["factory_id"] == supplier_id][["timestamp", "operating_status"]]
    con = hourly_df[hourly_df["factory_id"] == consumer_id][["timestamp", "operating_status"]]
    merged = pd.merge(sup, con, on="timestamp", suffixes=("_sup", "_con"))
    if merged.empty:
        return 0, 0.0
    con_op = merged["operating_status_con"] == "OPERATING"
    both_op = (merged["operating_status_sup"] == "OPERATING") & con_op
    con_hours = int(con_op.sum())
    overlap_hours = int(both_op.sum())
    overlap_pct = round((overlap_hours / con_hours) * 100.0, 2) if con_hours > 0 else 0.0
    return overlap_hours, overlap_pct


def screen_factory_heat_matches(
    factories_df: pd.DataFrame,
    hourly_df: pd.DataFrame,
    min_temp_approach_c: float = 10.0,
    max_distance_km: float = 35.0,
) -> list[Phase1MatchRecord]:
    """Screen all distinct supplier-consumer factory pairs deterministically."""
    if not REQUIRED_FACTORY_COLS.issubset(factories_df.columns):
        missing = sorted(REQUIRED_FACTORY_COLS - set(factories_df.columns))
        raise ValueError(f"Missing required factory columns: {missing}")
    if not REQUIRED_HOURLY_COLS.issubset(hourly_df.columns):
        missing = sorted(REQUIRED_HOURLY_COLS - set(hourly_df.columns))
        raise ValueError(f"Missing required hourly columns: {missing}")

    results: list[Phase1MatchRecord] = []
    rows = factories_df.to_dict(orient="records")

    for sup in rows:
        for con in rows:
            if sup["factory_id"] == con["factory_id"]:
                continue

            # Check for missing or invalid numeric values
            numeric_fields_sup = ["latitude", "longitude", "source_temperature_c", "available_thermal_power_kw", "heat_demand_kw"]
            numeric_fields_con = ["latitude", "longitude", "required_temperature_c", "available_thermal_power_kw", "heat_demand_kw"]
            has_na = any(pd.isna(sup[k]) for k in numeric_fields_sup) or any(pd.isna(con[k]) for k in numeric_fields_con)
            if has_na:
                results.append(
                    Phase1MatchRecord(
                        supplier_factory_id=str(sup["factory_id"]),
                        supplier_factory_name=str(sup["factory_name"]),
                        supplier_industry=str(sup["industry_type"]),
                        consumer_factory_id=str(con["factory_id"]),
                        consumer_factory_name=str(con["factory_name"]),
                        consumer_industry=str(con["industry_type"]),
                        supplier_surplus_kw=0.0,
                        consumer_deficit_kw=0.0,
                        allocatable_heat_kw=0.0,
                        source_temperature_c=0.0,
                        required_temperature_c=0.0,
                        operating_overlap_hours=0,
                        operating_overlap_pct=0.0,
                        distance_km=0.0,
                        compatibility_status="INSUFFICIENT_DATA",
                        rejection_reasons=("Missing or NaN required numeric fields.",),
                        match_explanation="Rejected due to incomplete factory data.",
                        preliminary_note="Preliminary screening only; requires simulation-engine validation.",
                        data_classification=str(sup["data_classification"]),
                        data_source=str(sup["data_source"]),
                    )
                )
                continue

            has_negative = any(float(sup[k]) < 0 for k in ["source_temperature_c", "available_thermal_power_kw", "heat_demand_kw"]) or any(
                float(con[k]) < 0 for k in ["required_temperature_c", "available_thermal_power_kw", "heat_demand_kw"]
            )
            if has_negative:
                results.append(
                    Phase1MatchRecord(
                        supplier_factory_id=str(sup["factory_id"]),
                        supplier_factory_name=str(sup["factory_name"]),
                        supplier_industry=str(sup["industry_type"]),
                        consumer_factory_id=str(con["factory_id"]),
                        consumer_factory_name=str(con["factory_name"]),
                        consumer_industry=str(con["industry_type"]),
                        supplier_surplus_kw=0.0,
                        consumer_deficit_kw=0.0,
                        allocatable_heat_kw=0.0,
                        source_temperature_c=float(sup["source_temperature_c"]),
                        required_temperature_c=float(con["required_temperature_c"]),
                        operating_overlap_hours=0,
                        operating_overlap_pct=0.0,
                        distance_km=0.0,
                        compatibility_status="INSUFFICIENT_DATA",
                        rejection_reasons=("Negative temperature, power, or demand detected.",),
                        match_explanation="Rejected due to invalid negative physical values.",
                        preliminary_note="Preliminary screening only; requires simulation-engine validation.",
                        data_classification=str(sup["data_classification"]),
                        data_source=str(sup["data_source"]),
                    )
                )
                continue

            # A. Heat availability (no double-counting of internal demand)
            sup_surplus_kw = round(max(0.0, float(sup["available_thermal_power_kw"]) - float(sup["heat_demand_kw"])), 2)
            con_deficit_kw = round(max(0.0, float(con["heat_demand_kw"]) - float(con["available_thermal_power_kw"])), 2)
            allocatable_kw = round(min(sup_surplus_kw, con_deficit_kw), 2)

            # B. Temperature compatibility
            src_temp = float(sup["source_temperature_c"])
            req_temp = float(con["required_temperature_c"])
            temp_ok = (src_temp - min_temp_approach_c) >= req_temp

            # C. Operating schedule compatibility
            overlap_hours, overlap_pct = _compute_operating_overlap(hourly_df, str(sup["factory_id"]), str(con["factory_id"]))
            schedule_ok = overlap_hours > 0

            # D. Geographic compatibility
            dist_km = round(haversine_km(float(sup["latitude"]), float(sup["longitude"]), float(con["latitude"]), float(con["longitude"])), 2)
            dist_ok = dist_km <= max_distance_km

            reasons: list[str] = []
            if con_deficit_kw <= 0.0:
                reasons.append(f"Consumer has no heat deficit (deficit={con_deficit_kw} kW); not eligible for external heat supply.")
            if sup_surplus_kw <= 0.0:
                reasons.append(f"Supplier has no surplus heat (surplus={sup_surplus_kw} kW); cannot supply external factories.")
            if not temp_ok:
                reasons.append(f"Temperature incompatible: {src_temp}C - {min_temp_approach_c}C approach < {req_temp}C required.")
            if not schedule_ok:
                reasons.append("No overlapping operating hours in hourly schedule.")
            if not dist_ok:
                reasons.append(f"Distance {dist_km} km exceeds max_distance_km={max_distance_km} km.")

            if not reasons:
                status: MatchStatus = "COMPATIBLE"
                explanation = (
                    f"Preliminary candidate: {sup['factory_id']} ({sup['industry_type']}) can supply up to "
                    f"{allocatable_kw} kW at {src_temp}C to {con['factory_id']} ({con['industry_type']}) "
                    f"requiring {req_temp}C ({overlap_hours} overlapping hrs, {dist_km} km)."
                )
            elif con_deficit_kw <= 0.0:
                status = "NO_HEAT_DEMAND"
                explanation = reasons[0]
            elif sup_surplus_kw <= 0.0:
                status = "NO_SURPLUS_HEAT"
                explanation = reasons[0]
            elif not temp_ok:
                status = "INCOMPATIBLE_TEMPERATURE"
                explanation = reasons[0]
            elif not schedule_ok:
                status = "NO_SCHEDULE_OVERLAP"
                explanation = reasons[0]
            else:
                status = "DISTANCE_LIMIT_EXCEEDED"
                explanation = reasons[0]

            results.append(
                Phase1MatchRecord(
                    supplier_factory_id=str(sup["factory_id"]),
                    supplier_factory_name=str(sup["factory_name"]),
                    supplier_industry=str(sup["industry_type"]),
                    consumer_factory_id=str(con["factory_id"]),
                    consumer_factory_name=str(con["factory_name"]),
                    consumer_industry=str(con["industry_type"]),
                    supplier_surplus_kw=sup_surplus_kw,
                    consumer_deficit_kw=con_deficit_kw,
                    allocatable_heat_kw=allocatable_kw if status == "COMPATIBLE" else 0.0,
                    source_temperature_c=src_temp,
                    required_temperature_c=req_temp,
                    operating_overlap_hours=overlap_hours,
                    operating_overlap_pct=overlap_pct,
                    distance_km=dist_km,
                    compatibility_status=status,
                    rejection_reasons=tuple(reasons),
                    match_explanation=explanation,
                    preliminary_note="Preliminary distance-based candidate; not proven economically feasible without simulation-engine validation.",
                    data_classification=str(sup["data_classification"]),
                    data_source=str(sup["data_source"]),
                )
            )

    return results


def summarize_multi_factory_competition(matches: list[Phase1MatchRecord]) -> dict[str, dict]:
    """Identify suppliers with multiple competing consumers and consumers with multiple suppliers."""
    compatible = [m for m in matches if m.compatibility_status == "COMPATIBLE"]
    by_supplier: dict[str, list[Phase1MatchRecord]] = {}
    by_consumer: dict[str, list[Phase1MatchRecord]] = {}
    for m in compatible:
        by_supplier.setdefault(m.supplier_factory_id, []).append(m)
        by_consumer.setdefault(m.consumer_factory_id, []).append(m)

    return {
        "competing_consumers_per_supplier": {
            sup_id: [m.consumer_factory_id for m in items]
            for sup_id, items in by_supplier.items()
            if len(items) > 1
        },
        "multiple_suppliers_per_consumer": {
            con_id: [m.supplier_factory_id for m in items]
            for con_id, items in by_consumer.items()
            if len(items) > 1
        },
    }
