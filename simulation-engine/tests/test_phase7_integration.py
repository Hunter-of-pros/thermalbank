"""Phase 7 end-to-end integration test for simulation-engine + OpenAPI + 3D visualization.

Scenario:
- Cement factory produces waste heat (high-grade kiln + medium-grade cooler).
- Some heat is reused internally by the cement factory.
- Suitable excess heat is transferred to a textile factory.
- Some surplus heat is charged into thermal storage.
- Suitable remaining heat is sent to the ORC electricity generation unit.
- Remaining excess/low-grade heat is accounted as rejected.
- Dashboard-facing EnergyBalance/Storage/ORC values and 3D VisualizationData agree identically.
- Serialized SimulationResult passes OpenAPI 3.1 JSON Schema validation.
"""

from __future__ import annotations

import dataclasses
import json
import sys
import unittest
from datetime import datetime
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

import jsonschema
import yaml

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "simulation-engine"))

from thermalbank_engine import run_simulation
from thermalbank_engine.contracts import (
    CoordinatesData,
    FactoryData,
    HeatDemandData,
    HeatSourceData,
    ORCConfigurationData,
    OperatingScheduleData,
    SimulationEngineInput,
    SimulationSettingsData,
    StorageConfigurationData,
)


def _to_json_dict(obj: Any) -> Any:
    if dataclasses.is_dataclass(obj):
        return {k: _to_json_dict(v) for k, v in dataclasses.asdict(obj).items()}
    if isinstance(obj, list):
        return [_to_json_dict(item) for item in obj]
    if isinstance(obj, dict):
        return {k: _to_json_dict(v) for k, v in obj.items()}
    if isinstance(obj, UUID):
        return str(obj)
    if isinstance(obj, datetime):
        return obj.isoformat().replace("+00:00", "Z")
    return obj


class TestPhase7Integration(unittest.TestCase):
    def test_cement_to_textile_storage_orc_rejected_and_openapi_agreement(self) -> None:
        cement_id = UUID("11111111-1111-4111-8111-111111111101")
        textile_id = UUID("11111111-1111-4111-8111-111111111103")

        cement = FactoryData(
            id=cement_id,
            name="Atlas Cement Works (Simulated)",
            factory_type="cement",
            role="prosumer",
            coordinates=CoordinatesData(x_m=-120.0, y_m=0.0, z_m=-60.0),
            operating_schedule=OperatingScheduleData(
                start_hour=0, end_hour=24, days_per_week=7, capacity_factor=1.0
            ),
        )
        textile = FactoryData(
            id=textile_id,
            name="LoomCraft Textile Finishing (Simulated)",
            factory_type="textile",
            role="consumer",
            coordinates=CoordinatesData(x_m=-90.0, y_m=0.0, z_m=95.0),
            operating_schedule=OperatingScheduleData(
                start_hour=0, end_hour=24, days_per_week=7, capacity_factor=1.0
            ),
        )

        # High-grade kiln exhaust (routes to internal reuse, textile transfer, and storage)
        kiln_source = HeatSourceData(
            id=uuid4(),
            factory_id=cement_id,
            name="Rotary Kiln Exhaust",
            source_type="kiln_exhaust",
            thermal_power_kw=7000.0,
            recoverable_power_kw=5000.0,
            temperature_c=360.0,
            min_recoverable_temp_c=130.0,
            availability_factor=1.0,
        )
        # Mid-grade cooler exhaust (below storage_operating_temp - 60 = 220 C -> routes to ORC & rejected)
        cooler_source = HeatSourceData(
            id=uuid4(),
            factory_id=cement_id,
            name="Clinker Grate Cooler",
            source_type="kiln_exhaust",
            thermal_power_kw=3500.0,
            recoverable_power_kw=2500.0,
            temperature_c=205.0,
            min_recoverable_temp_c=110.0,
            availability_factor=1.0,
        )

        # Cement internal demand (raw meal preheating)
        cement_internal_demand = HeatDemandData(
            id=uuid4(),
            factory_id=cement_id,
            name="Raw Meal Drying",
            process_type="drying",
            required_power_kw=900.0,
            required_temperature_c=150.0,
            priority=1,
        )
        # Textile external demand
        textile_demand = HeatDemandData(
            id=uuid4(),
            factory_id=textile_id,
            name="Jet Dyeing Vat Heating",
            process_type="dyeing",
            required_power_kw=1400.0,
            required_temperature_c=130.0,
            priority=1,
        )

        # Storage capacity sized so kiln surplus charges it smoothly without absorbing all heat
        storage = StorageConfigurationData(
            id=UUID("44444444-4444-4444-8444-444444444401"),
            name="Central Thermal Bank",
            medium="therminol_oil",
            capacity_kwh=20000.0,
            initial_energy_kwh=5000.0,
            min_soc_pct=10.0,
            max_soc_pct=95.0,
            max_charge_power_kw=1500.0,
            max_discharge_power_kw=1500.0,
            charge_efficiency_pct=94.0,
            discharge_efficiency_pct=94.0,
            hourly_loss_pct=0.4,
            operating_temp_c=280.0,
            coordinates=CoordinatesData(x_m=0.0, y_m=0.0, z_m=0.0),
        )

        # ORC capped at 2500 kW so excess recoverable heat becomes rejected_heat_kwh
        orc = ORCConfigurationData(
            id=UUID("55555555-5555-4555-8555-555555555501"),
            name="Central ORC Unit",
            working_fluid="r245fa",
            min_input_temp_c=135.0,
            nominal_input_temp_c=260.0,
            min_thermal_input_kw=400.0,
            max_thermal_input_kw=2500.0,
            electrical_efficiency_pct=18.5,
            parasitic_load_pct=6.0,
            is_enabled=True,
            coordinates=CoordinatesData(x_m=25.0, y_m=0.0, z_m=-15.0),
        )

        settings = SimulationSettingsData(
            duration_hours=6.0,
            timestep_hours=1.0,
            ambient_temp_c=25.0,
            internal_reuse_priority_pct=100.0,
            pipe_loss_per_100m_pct=1.5,
            min_temp_approach_c=15.0,
            electricity_price_usd_per_kwh=0.12,
            fuel_price_usd_per_kwh_thermal=0.05,
            co2_emission_factor_kg_per_kwh_thermal=0.22,
            co2_emission_factor_kg_per_kwh_electric=0.45,
            optimization_mode="rule_based",
        )

        result = run_simulation(
            SimulationEngineInput(
                simulation_id=uuid4(),
                scenario_name="Phase 7 Cement-to-Textile Integration",
                factories=[cement, textile],
                heat_sources=[kiln_source, cooler_source],
                heat_demands=[cement_internal_demand, textile_demand],
                storage_config=storage,
                orc_config=orc,
                settings=settings,
                include_visualization=True,
            )
        )

        # 1. Verify all energy pathways are active & conserved
        eb = result.energy_balance
        self.assertTrue(eb.is_balanced)
        self.assertLessEqual(abs(eb.conservation_residual_kwh), 1e-3)
        self.assertGreater(eb.total_waste_heat_kwh, eb.total_recoverable_heat_kwh)
        self.assertGreater(eb.unrecoverable_heat_kwh, 0.0)
        self.assertGreater(eb.internal_reuse_kwh, 0.0)
        self.assertGreater(eb.transferred_heat_delivered_kwh, 0.0)
        self.assertGreater(eb.transfer_losses_kwh, 0.0)
        self.assertGreater(eb.storage_charged_kwh, 0.0)
        self.assertGreater(eb.orc_thermal_input_kwh, 0.0)
        self.assertGreater(eb.electricity_generated_kwh, 0.0)
        self.assertGreater(eb.rejected_heat_kwh, 0.0)
        self.assertEqual(result.orc_state.operating_status, "generating")

        # 2. Verify dashboard values and 3D VisualizationData agree identically
        vis = result.visualization
        self.assertIsNotNone(vis)
        assert vis is not None
        self.assertEqual(vis.simulation_id, result.simulation_id)
        self.assertAlmostEqual(vis.storage_fill_pct, result.storage_state.fill_pct, places=6)
        self.assertAlmostEqual(vis.storage_energy_kwh, result.storage_state.final_energy_kwh, places=6)
        self.assertEqual(vis.orc_operating_status, result.orc_state.operating_status)
        self.assertAlmostEqual(
            vis.orc_electrical_output_kw,
            result.orc_state.net_electricity_kwh / settings.duration_hours,
            places=6,
        )

        duration = settings.duration_hours
        flow_totals: dict[str, float] = {}
        for flow in vis.flows:
            flow_totals[flow.flow_type] = flow_totals.get(flow.flow_type, 0.0) + flow.heat_flow_power_kw * duration

        to_storage_pipe_losses = flow_totals.get("to_storage", 0.0) - eb.storage_charged_kwh
        to_orc_pipe_losses = flow_totals.get("to_orc", 0.0) - eb.orc_thermal_input_kwh
        self.assertGreater(to_storage_pipe_losses, 0.0)
        self.assertGreater(to_orc_pipe_losses, 0.0)

        self.assertAlmostEqual(flow_totals.get("internal_reuse", 0.0), eb.internal_reuse_kwh, places=4)
        self.assertAlmostEqual(
            flow_totals.get("inter_factory_transfer", 0.0) + to_storage_pipe_losses + to_orc_pipe_losses,
            eb.transferred_heat_sent_kwh,
            places=4,
        )
        self.assertAlmostEqual(flow_totals.get("rejected", 0.0), eb.rejected_heat_kwh, places=4)

        # 3. Validate serialized payload against OpenAPI 3.1 SimulationResult schema
        spec = yaml.safe_load((ROOT / "shared" / "contracts" / "openapi.yaml").read_text())
        schema = {
            "$schema": "https://json-schema.org/draft/2020-12/schema",
            "$ref": "#/components/schemas/SimulationResult",
            "components": spec["components"],
        }
        payload = _to_json_dict(result)
        jsonschema.validate(instance=payload, schema=schema)


if __name__ == "__main__":
    unittest.main()
