"""Automated validation tests for ThermalBank synthetic industrial waste heat fixtures.

Validates schema, industry coverage, 6 engineering scenarios, 8,640 hourly records,
Excel workbook sheets, missing/negative value rejection, and synthetic provenance labels.
"""

from __future__ import annotations

from pathlib import Path

import openpyxl
import pandas as pd
import pytest

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
EXCEL_PATH = BASE_DIR / "excel" / "ThermalBank_Synthetic_Industrial_Data.xlsx"

REQUIRED_FACTORY_FIELDS = [
    "factory_id",
    "factory_name",
    "industry_type",
    "latitude",
    "longitude",
    "source_temperature_c",
    "available_thermal_power_kw",
    "heat_demand_kw",
    "required_temperature_c",
    "operating_hours_per_day",
    "operating_schedule",
    "maintenance_schedule",
    "storage_available",
    "storage_capacity_kwh_th",
    "orc_candidate",
    "data_classification",
    "data_source",
]


def validate_factory_dataframe(df: pd.DataFrame) -> None:
    """Validate factory records without silently filling missing values."""
    missing_cols = [c for c in REQUIRED_FACTORY_FIELDS if c not in df.columns]
    if missing_cols:
        raise ValueError(f"Missing required columns: {missing_cols}")

    if df[REQUIRED_FACTORY_FIELDS].isna().any().any():
        raise ValueError("Missing (NaN) values detected; do not silently fill missing values.")

    numeric_non_negative = [
        "source_temperature_c",
        "available_thermal_power_kw",
        "heat_demand_kw",
        "required_temperature_c",
        "operating_hours_per_day",
        "storage_capacity_kwh_th",
    ]
    for col in numeric_non_negative:
        if (df[col] < 0).any():
            raise ValueError(f"Negative values detected in {col}.")


@pytest.fixture(scope="module")
def factories_df() -> pd.DataFrame:
    return pd.read_csv(DATA_DIR / "factory_scenarios.csv")


@pytest.fixture(scope="module")
def hourly_df() -> pd.DataFrame:
    return pd.read_csv(DATA_DIR / "hourly_industrial_data.csv")


def test_factory_data_validation(factories_df: pd.DataFrame) -> None:
    validate_factory_dataframe(factories_df)
    assert len(factories_df) == 12
    # Simulated Bengaluru coordinates
    assert factories_df["latitude"].between(12.5, 13.5).all()
    assert factories_df["longitude"].between(77.0, 78.2).all()


def test_industry_coverage(factories_df: pd.DataFrame) -> None:
    counts = factories_df["industry_type"].value_counts().to_dict()
    assert counts == {
        "Cement": 3,
        "Steel": 3,
        "Textile": 3,
        "Food Processing": 3,
    }


def test_heat_supply_vs_demand(factories_df: pd.DataFrame) -> None:
    excess = factories_df[factories_df["available_thermal_power_kw"] > factories_df["heat_demand_kw"]]
    deficit = factories_df[factories_df["heat_demand_kw"] > factories_df["available_thermal_power_kw"]]
    assert len(excess) >= 3
    assert len(deficit) >= 3


def test_temperature_compatibility(factories_df: pd.DataFrame) -> None:
    high_src = factories_df.loc[factories_df["factory_id"] == "FAC-STL-01", "source_temperature_c"].iloc[0]
    low_req = factories_df.loc[factories_df["factory_id"] == "FAC-TEX-01", "required_temperature_c"].iloc[0]
    assert high_src > low_req

    low_src = factories_df.loc[factories_df["factory_id"] == "FAC-FOOD-03", "source_temperature_c"].iloc[0]
    high_req = factories_df.loc[factories_df["factory_id"] == "FAC-STL-03", "required_temperature_c"].iloc[0]
    assert low_src < high_req


def test_operating_schedule_compatibility(factories_df: pd.DataFrame) -> None:
    day_sched = factories_df.loc[factories_df["factory_id"] == "FAC-CEM-02", "operating_schedule"].iloc[0]
    night_sched = factories_df.loc[factories_df["factory_id"] == "FAC-TEX-03", "operating_schedule"].iloc[0]
    assert "06:00-22:00" in day_sched
    assert "22:00-06:00" in night_sched


def test_multiple_consumer_allocation(factories_df: pd.DataFrame) -> None:
    supplier_kw = factories_df.loc[factories_df["factory_id"] == "FAC-STL-01", "available_thermal_power_kw"].iloc[0]
    consumers = factories_df[factories_df["factory_id"].isin(["FAC-TEX-01", "FAC-FOOD-01", "FAC-FOOD-02"])]
    total_consumer_demand = consumers["heat_demand_kw"].sum()
    assert len(consumers) == 3
    assert supplier_kw > 0 and total_consumer_demand > 0


def test_storage_and_orc_opportunities(factories_df: pd.DataFrame) -> None:
    storage_candidates = factories_df[factories_df["storage_available"] == True]  # noqa: E712
    orc_candidates = factories_df[factories_df["orc_candidate"] == True]  # noqa: E712
    assert len(storage_candidates) >= 4
    assert (storage_candidates["storage_capacity_kwh_th"] > 0).all()
    assert len(orc_candidates) >= 3
    assert (orc_candidates["source_temperature_c"] >= 150.0).all()


def test_hourly_timeseries_completeness_and_bounds(hourly_df: pd.DataFrame) -> None:
    assert len(hourly_df) == 12 * 30 * 24  # 8,640 records
    assert not hourly_df.isna().any().any()
    for col in ["source_temperature_c", "available_thermal_power_kw", "heat_demand_kw", "required_temperature_c"]:
        assert (hourly_df[col] >= 0).all()


def test_missing_data_handling_raises(factories_df: pd.DataFrame) -> None:
    corrupted = factories_df.copy()
    corrupted.loc[0, "heat_demand_kw"] = None
    with pytest.raises(ValueError, match="Missing"):
        validate_factory_dataframe(corrupted)


def test_negative_value_detection_raises(factories_df: pd.DataFrame) -> None:
    corrupted = factories_df.copy()
    corrupted.loc[0, "available_thermal_power_kw"] = -10.0
    with pytest.raises(ValueError, match="Negative"):
        validate_factory_dataframe(corrupted)


def test_synthetic_data_classification(factories_df: pd.DataFrame, hourly_df: pd.DataFrame) -> None:
    assert (factories_df["data_classification"] == "SYNTHETIC_NOT_MEASURED").all()
    assert (factories_df["data_source"] == "THERMALBANK_SYNTHETIC_GENERATOR").all()
    assert (hourly_df["data_classification"] == "SYNTHETIC_NOT_MEASURED").all()


def test_excel_workbook_sheets() -> None:
    assert EXCEL_PATH.exists()
    wb = openpyxl.load_workbook(EXCEL_PATH, read_only=True)
    assert wb.sheetnames == [
        "Factory_Scenarios",
        "Hourly_30_Days",
        "Scenario_Catalog",
        "Storage_ORC",
        "Assumptions",
    ]
    wb.close()
