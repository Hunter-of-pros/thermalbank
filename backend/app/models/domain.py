"""SQLAlchemy ORM models for ThermalBank (owned by Member 2)."""

from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class FactoryModel(Base):
    __tablename__ = "factories"

    id: Mapped[uuid4] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    factory_type: Mapped[str] = mapped_column(String(50), nullable=False)
    role: Mapped[str] = mapped_column(String(50), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    coordinates: Mapped[dict] = mapped_column(JSON, nullable=False)
    operating_schedule: Mapped[dict] = mapped_column(JSON, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)

    heat_sources: Mapped[list["HeatSourceModel"]] = relationship(
        back_populates="factory",
        cascade="all, delete-orphan",
    )
    heat_demands: Mapped[list["HeatDemandModel"]] = relationship(
        back_populates="factory",
        cascade="all, delete-orphan",
    )


class HeatSourceModel(Base):
    __tablename__ = "heat_sources"

    id: Mapped[uuid4] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    factory_id: Mapped[uuid4] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("factories.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    source_type: Mapped[str] = mapped_column(String(50), nullable=False)
    thermal_power_kw: Mapped[float] = mapped_column(Float, nullable=False)
    recoverable_power_kw: Mapped[float] = mapped_column(Float, nullable=False)
    temperature_c: Mapped[float] = mapped_column(Float, nullable=False)
    min_recoverable_temp_c: Mapped[float] = mapped_column(Float, nullable=False)
    availability_factor: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)

    factory: Mapped["FactoryModel"] = relationship(back_populates="heat_sources")


class HeatDemandModel(Base):
    __tablename__ = "heat_demands"

    id: Mapped[uuid4] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    factory_id: Mapped[uuid4] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("factories.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    process_type: Mapped[str] = mapped_column(String(50), nullable=False)
    required_power_kw: Mapped[float] = mapped_column(Float, nullable=False)
    required_temperature_c: Mapped[float] = mapped_column(Float, nullable=False)
    max_temperature_c: Mapped[float | None] = mapped_column(Float, nullable=True)
    priority: Mapped[int] = mapped_column(Integer, default=3, nullable=False)
    flexible: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)

    factory: Mapped["FactoryModel"] = relationship(back_populates="heat_demands")


class StorageConfigModel(Base):
    __tablename__ = "storage_configs"

    id: Mapped[uuid4] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    medium: Mapped[str] = mapped_column(String(50), nullable=False)
    capacity_kwh: Mapped[float] = mapped_column(Float, nullable=False)
    initial_energy_kwh: Mapped[float] = mapped_column(Float, nullable=False)
    min_soc_pct: Mapped[float] = mapped_column(Float, nullable=False)
    max_soc_pct: Mapped[float] = mapped_column(Float, nullable=False)
    max_charge_power_kw: Mapped[float] = mapped_column(Float, nullable=False)
    max_discharge_power_kw: Mapped[float] = mapped_column(Float, nullable=False)
    charge_efficiency_pct: Mapped[float] = mapped_column(Float, nullable=False)
    discharge_efficiency_pct: Mapped[float] = mapped_column(Float, nullable=False)
    hourly_loss_pct: Mapped[float] = mapped_column(Float, nullable=False)
    operating_temp_c: Mapped[float] = mapped_column(Float, nullable=False)
    coordinates: Mapped[dict] = mapped_column(JSON, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)


class ORCConfigModel(Base):
    __tablename__ = "orc_configs"

    id: Mapped[uuid4] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    working_fluid: Mapped[str] = mapped_column(String(50), nullable=False)
    min_input_temp_c: Mapped[float] = mapped_column(Float, nullable=False)
    nominal_input_temp_c: Mapped[float] = mapped_column(Float, nullable=False)
    min_thermal_input_kw: Mapped[float] = mapped_column(Float, nullable=False)
    max_thermal_input_kw: Mapped[float] = mapped_column(Float, nullable=False)
    electrical_efficiency_pct: Mapped[float] = mapped_column(Float, nullable=False)
    parasitic_load_pct: Mapped[float] = mapped_column(Float, nullable=False)
    cooling_temp_c: Mapped[float] = mapped_column(Float, nullable=False)
    coordinates: Mapped[dict] = mapped_column(JSON, nullable=False)
    is_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)


class SimulationRunModel(Base):
    __tablename__ = "simulation_runs"

    id: Mapped[uuid4] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid4)
    name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    status: Mapped[str] = mapped_column(String(50), nullable=False)
    optimization_mode: Mapped[str] = mapped_column(String(50), nullable=False)
    duration_hours: Mapped[int] = mapped_column(Integer, nullable=False)
    time_step_hours: Mapped[float] = mapped_column(Float, nullable=False)
    result_payload: Mapped[dict] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
