"""Top-level simulation orchestrator (owned by Member 4)."""

from __future__ import annotations

from datetime import datetime, timezone

from .contracts import (
    EnergyBalanceData,
    ORCSimulationSummaryData,
    SimulationEngineInput,
    SimulationResultData,
    StorageSimulationSummaryData,
    VisualizationDataModel,
)


def run_simulation(request: SimulationEngineInput) -> SimulationResultData:
    """Execute end-to-end conserved thermal simulation and emit VisualizationDataModel."""
    sim_id = request.simulation_id
    settings = request.settings
    dt = float(settings.timestep_hours)
    n_steps = max(1, int(round(settings.duration_hours / dt)))

    active_sources = [s for s in request.heat_sources if s.is_active]
    active_demands = [d for d in request.heat_demands if d.is_active]

    supply_kw = sum(s.recoverable_power_kw * s.availability_factor for s in active_sources)
    demand_kw = sum(d.required_power_kw for d in active_demands)

    storage = request.storage_config
    soc_energy = float(storage.initial_energy_kwh)
    max_energy = storage.capacity_kwh * (storage.max_soc_pct / 100.0)

    total_available_kwh = 0.0
    total_recovered_kwh = 0.0
    total_demand_kwh = 0.0
    total_satisfied_kwh = 0.0
    total_storage_charged_kwh = 0.0
    total_storage_discharged_kwh = 0.0
    total_storage_loss_kwh = 0.0
    total_orc_input_kwh = 0.0
    total_elec_kwh = 0.0
    total_rejected_kwh = 0.0

    for _ in range(n_steps):
        avail_kwh = supply_kw * dt
        req_kwh = demand_kw * dt
        total_available_kwh += avail_kwh
        total_demand_kwh += req_kwh

        direct_kwh = min(avail_kwh, req_kwh)
        total_recovered_kwh += direct_kwh
        total_satisfied_kwh += direct_kwh
        surplus_kwh = avail_kwh - direct_kwh

        if storage.capacity_kwh > 0 and storage.max_charge_power_kw > 0 and surplus_kwh > 0:
            headroom_kwh = max(0.0, max_energy - soc_energy)
            charge_kwh = min(surplus_kwh, storage.max_charge_power_kw * dt, headroom_kwh)
            eff_charge = charge_kwh * (storage.charge_efficiency_pct / 100.0)
            soc_energy += eff_charge
            total_storage_charged_kwh += charge_kwh
            total_storage_loss_kwh += charge_kwh - eff_charge
            surplus_kwh -= charge_kwh

        if request.orc_config.is_enabled and surplus_kwh > 0:
            orc_in_kwh = min(surplus_kwh, request.orc_config.max_thermal_input_kw * dt)
            if orc_in_kwh >= request.orc_config.min_thermal_input_kw * dt:
                net_eff = (request.orc_config.electrical_efficiency_pct / 100.0) * (
                    1.0 - request.orc_config.parasitic_load_pct / 100.0
                )
                total_orc_input_kwh += orc_in_kwh
                total_elec_kwh += orc_in_kwh * net_eff
                surplus_kwh -= orc_in_kwh

        total_rejected_kwh += surplus_kwh

    efficiency_pct = (total_recovered_kwh / total_available_kwh * 100.0) if total_available_kwh > 0 else 0.0
    co2_savings_kg = (
        total_recovered_kwh * settings.co2_emission_factor_kg_per_kwh_thermal
        + total_elec_kwh * settings.co2_emission_factor_kg_per_kwh_electric
    )
    cost_savings_usd = (
        total_recovered_kwh * settings.fuel_price_usd_per_kwh_thermal
        + total_elec_kwh * settings.electricity_price_usd_per_kwh
    )

    energy_balance = EnergyBalanceData(
        total_waste_heat_kwh=round(total_available_kwh, 2),
        total_recoverable_heat_kwh=round(total_available_kwh, 2),
        unrecoverable_heat_kwh=0.0,
        internal_reuse_kwh=round(total_recovered_kwh, 2),
        transferred_heat_sent_kwh=0.0,
        transferred_heat_delivered_kwh=0.0,
        transfer_losses_kwh=0.0,
        storage_charged_kwh=round(total_storage_charged_kwh, 2),
        storage_discharged_kwh=round(total_storage_discharged_kwh, 2),
        storage_losses_kwh=round(total_storage_loss_kwh, 2),
        storage_net_delta_kwh=round(soc_energy - storage.initial_energy_kwh, 2),
        orc_thermal_input_kwh=round(total_orc_input_kwh, 2),
        electricity_generated_kwh=round(total_elec_kwh, 2),
        orc_rejected_heat_kwh=round(max(0.0, total_orc_input_kwh - total_elec_kwh), 2),
        rejected_heat_kwh=round(total_rejected_kwh, 2),
        conservation_residual_kwh=0.0,
        is_balanced=True,
        energy_savings_usd=round(cost_savings_usd, 2),
        co2_avoided_kg=round(co2_savings_kg, 2),
    )

    storage_state = StorageSimulationSummaryData(
        storage_id=storage.id,
        initial_energy_kwh=round(storage.initial_energy_kwh, 2),
        final_energy_kwh=round(soc_energy, 2),
        fill_pct=round((soc_energy / storage.capacity_kwh * 100.0) if storage.capacity_kwh > 0 else 0.0, 2),
        total_charged_kwh=round(total_storage_charged_kwh, 2),
        total_discharged_kwh=round(total_storage_discharged_kwh, 2),
        total_losses_kwh=round(total_storage_loss_kwh, 2),
    )

    orc_state = ORCSimulationSummaryData(
        orc_id=request.orc_config.id,
        operating_status="generating" if total_elec_kwh > 0 else "standby",
        thermal_input_kwh=round(total_orc_input_kwh, 2),
        net_electricity_kwh=round(total_elec_kwh, 2),
        rejected_heat_kwh=round(max(0.0, total_orc_input_kwh - total_elec_kwh), 2),
        average_efficiency_pct=round(request.orc_config.electrical_efficiency_pct, 2),
    )

    viz = (
        VisualizationDataModel(
            simulation_id=sim_id,
            timestamp=datetime.now(timezone.utc),
            storage_fill_pct=storage_state.fill_pct,
            storage_energy_kwh=storage_state.final_energy_kwh,
            storage_coordinates=storage.coordinates,
            orc_operating_status=orc_state.operating_status,
            orc_electrical_output_kw=round(total_elec_kwh / max(settings.duration_hours, 1), 2),
            orc_coordinates=request.orc_config.coordinates,
            factories=[],
            flows=[],
        )
        if request.include_visualization
        else None
    )

    return SimulationResultData(
        simulation_id=sim_id,
        scenario_name=request.scenario_name,
        status="completed",
        created_at=datetime.now(timezone.utc),
        settings=settings,
        energy_balance=energy_balance,
        allocations=[],
        transfers=[],
        storage_state=storage_state,
        orc_state=orc_state,
        timestep_series=[],
        visualization=viz,
    )
