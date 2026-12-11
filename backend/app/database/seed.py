"""Idempotent database seed data for ThermalBank (owned by Member 2)."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.domain import (
    FactoryModel,
    HeatDemandModel,
    HeatSourceModel,
    ORCConfigModel,
    StorageConfigModel,
)


def seed_database(db: Session) -> None:
    """Populate initial factories, heat sources, heat demands, storage, and ORC config if empty."""
    has_factories = db.scalar(select(FactoryModel.id).limit(1)) is not None
    if not has_factories:
        cement_id = UUID("11111111-1111-4111-8111-111111111101")
        steel_id = UUID("11111111-1111-4111-8111-111111111102")
        textile_id = UUID("11111111-1111-4111-8111-111111111103")
        food_id = UUID("11111111-1111-4111-8111-111111111104")

        factories = [
            FactoryModel(
                id=cement_id,
                name="Atlas Cement Works (Simulated)",
                factory_type="cement",
                role="producer",
                description="Simulated rotary kiln cement facility",
                coordinates={"x_m": -120.0, "y_m": 0.0, "z_m": -60.0, "latitude": 23.0225, "longitude": 72.5714},
                operating_schedule={"start_hour": 0, "end_hour": 24, "days_per_week": 7, "capacity_factor": 0.92},
                is_active=True,
            ),
            FactoryModel(
                id=steel_id,
                name="Vanguard Steel Mill (Simulated)",
                factory_type="steel",
                role="prosumer",
                description="Simulated electric arc furnace & rolling mill",
                coordinates={"x_m": 100.0, "y_m": 0.0, "z_m": -80.0, "latitude": 23.0240, "longitude": 72.5740},
                operating_schedule={"start_hour": 0, "end_hour": 24, "days_per_week": 7, "capacity_factor": 0.88},
                is_active=True,
            ),
            FactoryModel(
                id=textile_id,
                name="LoomCraft Textiles (Simulated)",
                factory_type="textile",
                role="consumer",
                description="Simulated dyeing and fabric finishing plant",
                coordinates={"x_m": -80.0, "y_m": 0.0, "z_m": 110.0, "latitude": 23.0205, "longitude": 72.5720},
                operating_schedule={"start_hour": 6, "end_hour": 22, "days_per_week": 6, "capacity_factor": 0.85},
                is_active=True,
            ),
            FactoryModel(
                id=food_id,
                name="FreshPeak Foods (Simulated)",
                factory_type="food_processing",
                role="consumer",
                description="Simulated pasteurization and sterilization plant",
                coordinates={"x_m": 110.0, "y_m": 0.0, "z_m": 95.0, "latitude": 23.0210, "longitude": 72.5750},
                operating_schedule={"start_hour": 5, "end_hour": 21, "days_per_week": 6, "capacity_factor": 0.80},
                is_active=True,
            ),
        ]
        db.add_all(factories)

        heat_sources = [
            HeatSourceModel(
                id=UUID("22222222-2222-4222-8222-222222222201"),
                factory_id=cement_id,
                name="Rotary Kiln Exhaust",
                source_type="kiln_exhaust",
                thermal_power_kw=1800.0,
                recoverable_power_kw=1350.0,
                temperature_c=340.0,
                min_recoverable_temp_c=120.0,
                availability_factor=0.92,
                is_active=True,
            ),
            HeatSourceModel(
                id=UUID("22222222-2222-4222-8222-222222222202"),
                factory_id=steel_id,
                name="EAF Off-Gas",
                source_type="furnace_offgas",
                thermal_power_kw=1500.0,
                recoverable_power_kw=1100.0,
                temperature_c=420.0,
                min_recoverable_temp_c=140.0,
                availability_factor=0.88,
                is_active=True,
            ),
        ]
        db.add_all(heat_sources)

        heat_demands = [
            HeatDemandModel(
                id=UUID("33333333-3333-4333-8333-333333333301"),
                factory_id=textile_id,
                name="Dyeing Vat Steam",
                process_type="dyeing",
                required_power_kw=750.0,
                required_temperature_c=145.0,
                max_temperature_c=200.0,
                priority=1,
                flexible=True,
                is_active=True,
            ),
            HeatDemandModel(
                id=UUID("33333333-3333-4333-8333-333333333302"),
                factory_id=food_id,
                name="Pasteurization Loop",
                process_type="pasteurization",
                required_power_kw=500.0,
                required_temperature_c=110.0,
                max_temperature_c=160.0,
                priority=2,
                flexible=True,
                is_active=True,
            ),
            HeatDemandModel(
                id=UUID("33333333-3333-4333-8333-333333333303"),
                factory_id=steel_id,
                name="Scrap Preheating",
                process_type="preheating",
                required_power_kw=400.0,
                required_temperature_c=180.0,
                max_temperature_c=300.0,
                priority=2,
                flexible=False,
                is_active=True,
            ),
        ]
        db.add_all(heat_demands)

    has_storage = db.scalar(select(StorageConfigModel.id).limit(1)) is not None
    if not has_storage:
        db.add(
            StorageConfigModel(
                id=UUID("44444444-4444-4444-8444-444444444401"),
                name="Central Molten Salt Bank",
                medium="molten_salt",
                capacity_kwh=10000.0,
                initial_energy_kwh=4000.0,
                min_soc_pct=10.0,
                max_soc_pct=95.0,
                max_charge_power_kw=1500.0,
                max_discharge_power_kw=1200.0,
                charge_efficiency_pct=94.0,
                discharge_efficiency_pct=92.0,
                hourly_loss_pct=0.35,
                operating_temp_c=320.0,
                coordinates={"x_m": 0.0, "y_m": 0.0, "z_m": 0.0, "latitude": 23.0220, "longitude": 72.5730},
            )
        )

    has_orc = db.scalar(select(ORCConfigModel.id).limit(1)) is not None
    if not has_orc:
        db.add(
            ORCConfigModel(
                id=UUID("55555555-5555-4555-8555-555555555501"),
                name="Central ORC Turbine Unit 1",
                working_fluid="r245fa",
                min_input_temp_c=120.0,
                nominal_input_temp_c=220.0,
                min_thermal_input_kw=150.0,
                max_thermal_input_kw=1500.0,
                electrical_efficiency_pct=16.5,
                parasitic_load_pct=6.0,
                coordinates={"x_m": 30.0, "y_m": 0.0, "z_m": -20.0, "latitude": 23.0222, "longitude": 72.5733},
                is_enabled=True,
            )
        )

    db.commit()


def main() -> None:
    """Explicit CLI entrypoint to populate demo factories into an already-migrated DB."""
    from app.database.session import SessionLocal

    with SessionLocal() as db:
        seed_database(db)


if __name__ == "__main__":
    main()
