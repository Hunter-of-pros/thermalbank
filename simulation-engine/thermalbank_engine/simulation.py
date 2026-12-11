"""Top-level simulation orchestrator (owned by Member 4)."""

from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4

from .contracts import (
    EnergyBalanceData,
    HeatAllocationData,
    HeatTransferData,
    ORCSimulationSummaryData,
    SimulationEngineInput,
    SimulationResultData,
    StorageSimulationSummaryData,
)


def _validate_inputs(request: SimulationEngineInput) -> None:
    if request.settings.duration_hours <= 0 or request.settings.timestep_hours <= 0:
        raise ValueError("duration_hours and timestep_hours must be positive.")
    if request.storage_config.capacity_kwh < 0:
        raise ValueError("storage_config.capacity_kwh cannot be negative.")
    for s in request.heat_sources:
        if s.thermal_power_kw < 0 or s.recoverable_power_kw < 0 or s.temperature_c < 0:
            raise ValueError(f"Negative physical quantity in HeatSource {s.name}.")
    for d in request.heat_demands:
        if d.required_power_kw < 0 or d.required_temperature_c < 0:
            raise ValueError(f"Negative physical quantity in HeatDemand {d.name}.")


def run_simulation(request: SimulationEngineInput) -> SimulationResultData:
    """Execute end-to-end conserved thermal simulation."""
    _validate_inputs(request)

    total_hours = float(request.settings.duration_hours)
    src_map = {s.id: s for s in request.heat_sources}
    dem_map = {d.id: d for d in request.heat_demands}

    # 1. Waste heat recovery
    total_waste_kwh = sum(
        s.thermal_power_kw * s.availability_factor * total_hours
        for s in request.heat_sources
        if s.is_active
    )
    total_recoverable_kwh = sum(
        min(s.thermal_power_kw, s.recoverable_power_kw) * s.availability_factor * total_hours
        for s in request.heat_sources
        if s.is_active
    )
    unrecoverable_kwh = max(0.0, total_waste_kwh - total_recoverable_kwh)

    # 2. Validate & execute heat transfers
    remaining_src_kwh = {
        s.id: min(s.thermal_power_kw, s.recoverable_power_kw) * s.availability_factor * total_hours
        for s in request.heat_sources
        if s.is_active
    }
    remaining_dem_kwh = {
        d.id: d.required_power_kw * total_hours
        for d in request.heat_demands
        if d.is_active
    }

    validated_allocations: list[HeatAllocationData] = []
    transfers: list[HeatTransferData] = []
    sent_kwh = 0.0
    delivered_kwh = 0.0
    transfer_loss_kwh = 0.0

    for alloc in request.ai_allocations or []:
        src = src_map.get(alloc.source_id)
        dem = dem_map.get(alloc.target_id) if alloc.target_id is not None else None
        if src is None or dem is None or not src.is_active or not dem.is_active:
            continue

        # Pinch temperature check
        if (src.temperature_c - request.settings.min_temp_approach_c) < dem.required_temperature_c:
            continue

        avail_kwh = remaining_src_kwh.get(src.id, 0.0)
        need_kwh = remaining_dem_kwh.get(dem.id, 0.0)
        req_kwh = max(0.0, alloc.allocated_power_kw * total_hours)
        actual_sent_kwh = min(req_kwh, avail_kwh, need_kwh)
        if actual_sent_kwh <= 1e-9:
            continue

        loss_pct = min(100.0, (alloc.distance_m / 100.0) * request.settings.pipe_loss_per_100m_pct)
        loss_kwh = actual_sent_kwh * (loss_pct / 100.0)
        deliv_kwh = actual_sent_kwh - loss_kwh

        remaining_src_kwh[src.id] -= actual_sent_kwh
        remaining_dem_kwh[dem.id] -= actual_sent_kwh
        sent_kwh += actual_sent_kwh
        delivered_kwh += deliv_kwh
        transfer_loss_kwh += loss_kwh

        actual_sent_kw = actual_sent_kwh / total_hours
        loss_kw = loss_kwh / total_hours
        validated_allocations.append(
            HeatAllocationData(
                id=alloc.id,
                source_id=alloc.source_id,
                source_factory_id=alloc.source_factory_id,
                target_type=alloc.target_type,
                target_id=alloc.target_id,
                target_factory_id=alloc.target_factory_id,
                allocated_power_kw=round(actual_sent_kw, 4),
                allocated_energy_kwh=round(actual_sent_kwh, 4),
                source_temp_c=src.temperature_c,
                delivered_temp_c=src.temperature_c,
                transfer_loss_kw=round(loss_kw, 4),
                distance_m=alloc.distance_m,
                priority_score=alloc.priority_score,
            )
        )
        transfers.append(
            HeatTransferData(
                id=uuid4(),
                source_factory_id=alloc.source_factory_id,
                destination_factory_id=alloc.target_factory_id or dem.factory_id,
                source_id=alloc.source_id,
                demand_id=dem.id,
                sent_power_kw=round(actual_sent_kw, 4),
                delivered_power_kw=round(deliv_kwh / total_hours, 4),
                pipe_loss_kw=round(loss_kw, 4),
                sent_energy_kwh=round(actual_sent_kwh, 4),
                delivered_energy_kwh=round(deliv_kwh, 4),
                pipe_loss_kwh=round(loss_kwh, 4),
                distance_m=alloc.distance_m,
                supply_temp_c=src.temperature_c,
                delivery_temp_c=src.temperature_c,
                status="feasible",
            )
        )

    # 3. Thermal Energy Storage (TES)
    remaining_pool_kwh = sum(remaining_src_kwh.values())
    sc = request.storage_config
    max_energy_kwh = sc.capacity_kwh * (sc.max_soc_pct / 100.0)
    headroom_kwh = max(0.0, max_energy_kwh - sc.initial_energy_kwh)
    max_charge_kwh = sc.max_charge_power_kw * total_hours
    storage_charged_kwh = min(remaining_pool_kwh, headroom_kwh, max_charge_kwh)
    remaining_pool_kwh -= storage_charged_kwh

    charge_eff = sc.charge_efficiency_pct / 100.0
    stored_gross_kwh = sc.initial_energy_kwh + storage_charged_kwh * charge_eff
    standby_loss_kwh = stored_gross_kwh * min(1.0, (sc.hourly_loss_pct / 100.0) * total_hours)
    final_energy_kwh = max(0.0, stored_gross_kwh - standby_loss_kwh)
    storage_losses_kwh = storage_charged_kwh * (1.0 - charge_eff) + standby_loss_kwh
    fill_pct = (final_energy_kwh / sc.capacity_kwh * 100.0) if sc.capacity_kwh > 0 else 0.0

    # 4. ORC Electricity Generation
    oc = request.orc_config
    max_src_temp = max((s.temperature_c for s in request.heat_sources if s.is_active), default=0.0)
    orc_input_kwh = 0.0
    electricity_kwh = 0.0
    orc_rejected_kwh = 0.0
    orc_status = "idle"
    if oc.is_enabled and max_src_temp >= oc.min_input_temp_c and remaining_pool_kwh >= oc.min_thermal_input_kw * total_hours:
        orc_input_kwh = min(remaining_pool_kwh, oc.max_thermal_input_kw * total_hours)
        remaining_pool_kwh -= orc_input_kwh
        net_eff = (oc.electrical_efficiency_pct / 100.0) * (1.0 - oc.parasitic_load_pct / 100.0)
        electricity_kwh = orc_input_kwh * net_eff
        orc_rejected_kwh = orc_input_kwh - electricity_kwh
        orc_status = "running"

    # 5. Residual heat & strict energy balance
    rejected_kwh = max(0.0, remaining_pool_kwh)
    residual_kwh = total_recoverable_kwh - (sent_kwh + storage_charged_kwh + orc_input_kwh + rejected_kwh)

    energy_balance = EnergyBalanceData(
        total_waste_heat_kwh=round(total_waste_kwh, 4),
        total_recoverable_heat_kwh=round(total_recoverable_kwh, 4),
        unrecoverable_heat_kwh=round(unrecoverable_kwh, 4),
        internal_reuse_kwh=0.0,
        transferred_heat_sent_kwh=round(sent_kwh, 4),
        transferred_heat_delivered_kwh=round(delivered_kwh, 4),
        transfer_losses_kwh=round(transfer_loss_kwh, 4),
        storage_charged_kwh=round(storage_charged_kwh, 4),
        storage_discharged_kwh=0.0,
        storage_losses_kwh=round(storage_losses_kwh, 4),
        storage_net_delta_kwh=round(final_energy_kwh - sc.initial_energy_kwh, 4),
        orc_thermal_input_kwh=round(orc_input_kwh, 4),
        electricity_generated_kwh=round(electricity_kwh, 4),
        orc_rejected_heat_kwh=round(orc_rejected_kwh, 4),
        rejected_heat_kwh=round(rejected_kwh, 4),
        conservation_residual_kwh=round(residual_kwh, 6),
        is_balanced=abs(residual_kwh) <= 1e-3,
        energy_savings_usd=round(delivered_kwh * request.settings.fuel_price_usd_per_kwh_thermal + electricity_kwh * request.settings.electricity_price_usd_per_kwh, 4),
        co2_avoided_kg=round(delivered_kwh * request.settings.co2_emission_factor_kg_per_kwh_thermal + electricity_kwh * request.settings.co2_emission_factor_kg_per_kwh_electric, 4),
    )

    return SimulationResultData(
        simulation_id=request.simulation_id,
        scenario_name=request.scenario_name,
        status="completed",
        created_at=datetime.now(timezone.utc),
        settings=request.settings,
        energy_balance=energy_balance,
        allocations=validated_allocations,
        transfers=transfers,
        storage_state=StorageSimulationSummaryData(
            storage_id=sc.id,
            initial_energy_kwh=round(sc.initial_energy_kwh, 4),
            final_energy_kwh=round(final_energy_kwh, 4),
            fill_pct=round(fill_pct, 2),
            total_charged_kwh=round(storage_charged_kwh, 4),
            total_discharged_kwh=0.0,
            total_losses_kwh=round(storage_losses_kwh, 4),
        ),
        orc_state=ORCSimulationSummaryData(
            orc_id=oc.id,
            operating_status=orc_status,
            thermal_input_kwh=round(orc_input_kwh, 4),
            net_electricity_kwh=round(electricity_kwh, 4),
            rejected_heat_kwh=round(orc_rejected_kwh, 4),
            average_efficiency_pct=round(oc.electrical_efficiency_pct, 2) if orc_input_kwh > 0 else 0.0,
        ),
        timestep_series=[],
        visualization=None,
    )
