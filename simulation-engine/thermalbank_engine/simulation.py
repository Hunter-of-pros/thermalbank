"""Top-level simulation orchestrator (owned by Member 4).

Executes conserved thermal simulation across factories, pipeline transfers,
thermal energy storage, and ORC electricity generation, and builds
VisualizationDataModel for the 3D Digital Twin.
"""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timezone
from typing import Literal
from uuid import UUID, uuid4

import numpy as np

from .contracts import (
    EnergyBalanceData,
    Factory3DNodeData,
    FactoryData,
    HeatAllocationData,
    HeatDemandData,
    HeatSourceData,
    HeatTransferData,
    ORCSimulationSummaryData,
    SimulationEngineInput,
    SimulationResultData,
    SimulationTimestepData,
    StorageSimulationSummaryData,
    VisualizationDataModel,
    VisualizationFlowData,
)
from .energy_balance import verify_energy_balance
from .orc import simulate_orc_detailed
from .recovery import calculate_recovery_breakdown_kw, is_factory_operating, power_kw_to_energy_kwh
from .rejected_heat import calculate_unallocated_recoverable_heat_kw
from .storage import step_storage
from .transfer import (
    calculate_pipe_transfer,
    compute_delivery_temperature_c,
    compute_pipe_loss_fraction,
    euclidean_distance_3d_m,
)

ORCOperatingStatus = Literal["offline", "standby", "generating", "overloaded"]
TransferStatus = Literal["active", "degraded", "idle"]


def _compute_timestep_durations(duration_hours: float, timestep_hours: float) -> list[float]:
    """Split duration_hours into positive timestep increments summing exactly to duration_hours."""
    if duration_hours <= 0.0 or timestep_hours <= 0.0:
        raise ValueError("duration_hours and timestep_hours must be > 0.")
    steps: list[float] = []
    remaining = float(duration_hours)
    while remaining > 1e-9:
        dt = float(min(timestep_hours, remaining))
        steps.append(dt)
        remaining -= dt
    return steps


def _make_allocation(
    source: HeatSourceData,
    target_type: str,
    target_id: UUID | None,
    target_factory_id: UUID | None,
    allocated_power_kw: float,
    dt_hours: float,
    delivered_temp_c: float,
    transfer_loss_kw: float,
    distance_m: float,
    priority_score: float,
) -> HeatAllocationData:
    return HeatAllocationData(
        id=uuid4(),
        source_id=source.id,
        source_factory_id=source.factory_id,
        target_type=target_type,
        target_id=target_id,
        target_factory_id=target_factory_id,
        allocated_power_kw=float(allocated_power_kw),
        allocated_energy_kwh=float(allocated_power_kw * dt_hours),
        source_temp_c=float(source.temperature_c),
        delivered_temp_c=float(delivered_temp_c),
        transfer_loss_kw=float(transfer_loss_kw),
        distance_m=float(distance_m),
        priority_score=float(np.clip(priority_score, 0.0, 1.0)),
    )


def run_simulation(request: SimulationEngineInput) -> SimulationResultData:
    """Execute end-to-end conserved thermal simulation and emit VisualizationDataModel."""
    settings = request.settings
    dt_list = _compute_timestep_durations(settings.duration_hours, settings.timestep_hours)

    factory_map: dict[UUID, FactoryData] = {f.id: f for f in request.factories if f.is_active}
    sources = [s for s in request.heat_sources if s.is_active and s.factory_id in factory_map]
    demands = [d for d in request.heat_demands if d.is_active and d.factory_id in factory_map]
    source_map: dict[UUID, HeatSourceData] = {s.id: s for s in sources}
    demand_map: dict[UUID, HeatDemandData] = {d.id: d for d in demands}

    storage_cfg = request.storage_config
    orc_cfg = request.orc_config
    cap = float(max(1e-6, storage_cfg.capacity_kwh))
    min_storage_energy = cap * (storage_cfg.min_soc_pct / 100.0)
    max_storage_energy = cap * (storage_cfg.max_soc_pct / 100.0)
    initial_storage_energy = float(
        np.clip(storage_cfg.initial_energy_kwh, min_storage_energy, max_storage_energy)
    )
    current_storage_energy = initial_storage_energy

    # Aggregate energy totals (kWh)
    total_waste_heat_kwh = 0.0
    total_recoverable_heat_kwh = 0.0
    unrecoverable_heat_kwh = 0.0
    internal_reuse_kwh = 0.0
    transferred_sent_kwh = 0.0
    transferred_delivered_kwh = 0.0
    transfer_losses_kwh = 0.0
    storage_charged_kwh = 0.0
    storage_discharged_kwh = 0.0
    storage_delivered_to_factory_kwh = 0.0
    storage_discharge_pipe_losses_kwh = 0.0
    storage_losses_kwh = 0.0
    orc_thermal_input_kwh = 0.0
    electricity_generated_kwh = 0.0
    orc_rejected_heat_kwh = 0.0
    rejected_heat_kwh = 0.0

    # Aggregate records across the simulation horizon for outputs & 3D visualization
    allocations_acc: dict[tuple[UUID, str, UUID | None, UUID | None], dict[str, float]] = {}
    transfers_acc: dict[tuple[UUID, UUID], dict[str, float]] = {}
    factory_waste_kwh: dict[UUID, float] = defaultdict(float)
    factory_demand_kwh: dict[UUID, float] = defaultdict(float)
    flow_acc: dict[tuple[UUID, UUID | None, UUID | None, str], dict[str, float]] = {}

    timestep_series: list[SimulationTimestepData] = []
    last_orc_status: ORCOperatingStatus = "offline" if not orc_cfg.is_enabled else "standby"

    # Pre-normalize AI allocations (if provided) as fractional shares per source
    ai_by_source: dict[UUID, list[HeatAllocationData]] = defaultdict(list)
    if request.ai_allocations:
        for alloc in request.ai_allocations:
            if alloc.source_id in source_map and alloc.allocated_power_kw > 0.0:
                ai_by_source[alloc.source_id].append(alloc)

    elapsed_hours = 0.0
    for step_idx, dt in enumerate(dt_list):
        day_of_week = int(elapsed_hours // 24) % 7
        hour_of_day = int(elapsed_hours) % 24
        elapsed_hours += dt

        step_recoverable_kwh = 0.0
        step_internal_kwh = 0.0
        step_transferred_sent_kwh = 0.0
        step_electricity_kwh = 0.0
        step_rejected_kwh = 0.0

        # 1. Determine available recoverable power per source and required power per demand
        initial_source_recoverable_kw: dict[UUID, float] = {}
        remaining_source_kw: dict[UUID, float] = {}
        step_source_internal_kw: dict[UUID, float] = defaultdict(float)
        step_source_transfer_kw: dict[UUID, float] = defaultdict(float)
        step_source_storage_kw: dict[UUID, float] = defaultdict(float)
        step_source_orc_kw: dict[UUID, float] = defaultdict(float)
        for src in sources:
            fac = factory_map[src.factory_id]
            cf = (
                fac.operating_schedule.capacity_factor
                if is_factory_operating(fac.operating_schedule, hour_of_day, day_of_week=day_of_week)
                else 0.0
            )
            gross_kw, rec_kw, unrec_kw = calculate_recovery_breakdown_kw(
                src, settings.ambient_temp_c, cf
            )
            total_waste_heat_kwh += power_kw_to_energy_kwh(gross_kw, dt)
            total_recoverable_heat_kwh += power_kw_to_energy_kwh(rec_kw, dt)
            unrecoverable_heat_kwh += power_kw_to_energy_kwh(unrec_kw, dt)
            step_recoverable_kwh += power_kw_to_energy_kwh(rec_kw, dt)
            factory_waste_kwh[fac.id] += power_kw_to_energy_kwh(gross_kw, dt)
            initial_source_recoverable_kw[src.id] = rec_kw
            remaining_source_kw[src.id] = rec_kw

        remaining_demand_kw: dict[UUID, float] = {}
        for dem in demands:
            fac = factory_map[dem.factory_id]
            operating = is_factory_operating(fac.operating_schedule, hour_of_day, day_of_week=day_of_week)
            req_kw = dem.required_power_kw * fac.operating_schedule.capacity_factor if operating else 0.0
            remaining_demand_kw[dem.id] = req_kw
            factory_demand_kwh[fac.id] += req_kw * dt

        # Per-step storage & ORC queues: (source, sent_power_kw, dist_m, loss_frac, delivery_temp_c)
        step_storage_charge_requests: list[tuple[HeatSourceData, float, float, float, float]] = []
        step_orc_requests: list[tuple[HeatSourceData, float]] = []

        def record_allocation(
            src: HeatSourceData,
            target_type: str,
            target_id: UUID | None,
            target_factory_id: UUID | None,
            power_kw: float,
            delivered_temp_c: float,
            loss_kw: float,
            distance_m: float,
            priority_score: float,
        ) -> None:
            key = (src.id, target_type, target_id, target_factory_id)
            if key not in allocations_acc:
                allocations_acc[key] = {
                    "energy_kwh": 0.0,
                    "loss_kwh": 0.0,
                    "weighted_temp": 0.0,
                    "distance_m": distance_m,
                    "priority_score": priority_score,
                }
            allocations_acc[key]["energy_kwh"] += power_kw * dt
            allocations_acc[key]["loss_kwh"] += loss_kw * dt
            allocations_acc[key]["weighted_temp"] += delivered_temp_c * (power_kw * dt)

        def record_flow(
            src_fac_id: UUID,
            dst_fac_id: UUID | None,
            dst_entity_id: UUID | None,
            flow_type: str,
            power_kw: float,
            temp_c: float,
            loss_fraction: float = 0.0,
        ) -> None:
            if power_kw <= 1e-9:
                return
            key = (src_fac_id, dst_fac_id, dst_entity_id, flow_type)
            if key not in flow_acc:
                flow_acc[key] = {
                    "energy_kwh": 0.0,
                    "weighted_temp": 0.0,
                    "max_loss_frac": loss_fraction,
                }
            flow_acc[key]["energy_kwh"] += power_kw * dt
            flow_acc[key]["weighted_temp"] += temp_c * (power_kw * dt)
            flow_acc[key]["max_loss_frac"] = max(flow_acc[key]["max_loss_frac"], loss_fraction)

        # 2. If AI allocations are provided, validate & clamp them physically first
        if request.ai_allocations:
            for src in sources:
                avail_kw = remaining_source_kw[src.id]
                if avail_kw <= 1e-9 or src.id not in ai_by_source:
                    continue
                proposals = ai_by_source[src.id]
                total_proposed = sum(p.allocated_power_kw for p in proposals)
                scale = min(1.0, avail_kw / total_proposed) if total_proposed > 0.0 else 0.0

                for prop in proposals:
                    alloc_kw = min(remaining_source_kw[src.id], prop.allocated_power_kw * scale)
                    if alloc_kw <= 1e-9:
                        continue

                    if prop.target_type in ("internal_reuse", "factory_transfer") and prop.target_id in demand_map:
                        dem = demand_map[prop.target_id]
                        dem_need_kw = remaining_demand_kw[dem.id]
                        if dem_need_kw <= 1e-9:
                            continue
                        src_fac = factory_map[src.factory_id]
                        dst_fac = factory_map[dem.factory_id]
                        dist = 0.0 if src_fac.id == dst_fac.id else euclidean_distance_3d_m(src_fac.coordinates, dst_fac.coordinates)
                        loss_frac = 0.0 if src_fac.id == dst_fac.id else compute_pipe_loss_fraction(dist, settings.pipe_loss_per_100m_pct)
                        deliv_temp = compute_delivery_temperature_c(src.temperature_c, settings.ambient_temp_c, loss_frac)
                        if deliv_temp - settings.min_temp_approach_c < dem.required_temperature_c:
                            continue
                        max_sent_kw = dem_need_kw / max(1e-6, 1.0 - loss_frac)
                        sent_kw = min(alloc_kw, max_sent_kw)
                        delivered_kw = sent_kw * (1.0 - loss_frac)
                        loss_kw = sent_kw - delivered_kw

                        remaining_source_kw[src.id] -= sent_kw
                        remaining_demand_kw[dem.id] = max(0.0, dem_need_kw - delivered_kw)

                        if src_fac.id == dst_fac.id:
                            internal_reuse_kwh += sent_kw * dt
                            step_internal_kwh += sent_kw * dt
                            step_source_internal_kw[src.id] += sent_kw
                            record_allocation(src, "internal_reuse", dem.id, dst_fac.id, sent_kw, deliv_temp, 0.0, 0.0, 1.0)
                            record_flow(src_fac.id, dst_fac.id, dem.id, "internal_reuse", sent_kw, src.temperature_c)
                        else:
                            transferred_sent_kwh += sent_kw * dt
                            transferred_delivered_kwh += delivered_kw * dt
                            transfer_losses_kwh += loss_kw * dt
                            step_transferred_sent_kwh += sent_kw * dt
                            step_source_transfer_kw[src.id] += sent_kw
                            record_allocation(src, "factory_transfer", dem.id, dst_fac.id, sent_kw, deliv_temp, loss_kw, dist, prop.priority_score)
                            record_flow(src_fac.id, dst_fac.id, dem.id, "inter_factory_transfer", sent_kw, src.temperature_c, loss_frac)
                            t_key = (src.id, dem.id)
                            if t_key not in transfers_acc:
                                transfers_acc[t_key] = {"sent_kwh": 0.0, "deliv_kwh": 0.0, "loss_kwh": 0.0, "dist": dist}
                            transfers_acc[t_key]["sent_kwh"] += sent_kw * dt
                            transfers_acc[t_key]["deliv_kwh"] += delivered_kw * dt
                            transfers_acc[t_key]["loss_kwh"] += loss_kw * dt

                    elif prop.target_type == "thermal_storage":
                        src_fac = factory_map[src.factory_id]
                        dist_st = euclidean_distance_3d_m(src_fac.coordinates, storage_cfg.coordinates)
                        lf_st = compute_pipe_loss_fraction(dist_st, settings.pipe_loss_per_100m_pct)
                        deliv_temp_st = compute_delivery_temperature_c(
                            src.temperature_c, settings.ambient_temp_c, lf_st
                        )
                        if deliv_temp_st - settings.min_temp_approach_c < storage_cfg.operating_temp_c:
                            continue
                        step_storage_charge_requests.append((src, alloc_kw, dist_st, lf_st, deliv_temp_st))
                        remaining_source_kw[src.id] -= alloc_kw
                    elif prop.target_type == "orc_unit":
                        step_orc_requests.append((src, alloc_kw))
                        remaining_source_kw[src.id] -= alloc_kw

        # 3. Deterministic merit-order allocation for unallocated recoverable heat (or full rule_based run)
        if not request.ai_allocations:
            # 3a. Internal reuse (same factory) weighted by internal_reuse_priority_pct
            internal_cap_frac = float(np.clip(settings.internal_reuse_priority_pct / 100.0, 0.0, 1.0))
            if internal_cap_frac > 0.0:
                for src in sorted(sources, key=lambda s: -s.temperature_c):
                    avail_kw = remaining_source_kw[src.id] * internal_cap_frac
                    if avail_kw <= 1e-9:
                        continue
                    same_fac_demands = sorted(
                        [d for d in demands if d.factory_id == src.factory_id and remaining_demand_kw[d.id] > 1e-9],
                        key=lambda d: (d.priority, -d.required_temperature_c),
                    )
                    for dem in same_fac_demands:
                        if src.temperature_c - settings.min_temp_approach_c < dem.required_temperature_c:
                            continue
                        alloc_kw = min(avail_kw, remaining_source_kw[src.id], remaining_demand_kw[dem.id])
                        if alloc_kw <= 1e-9:
                            continue
                        remaining_source_kw[src.id] -= alloc_kw
                        avail_kw -= alloc_kw
                        remaining_demand_kw[dem.id] -= alloc_kw
                        internal_reuse_kwh += alloc_kw * dt
                        step_internal_kwh += alloc_kw * dt
                        step_source_internal_kw[src.id] += alloc_kw
                        record_allocation(
                            src, "internal_reuse", dem.id, dem.factory_id, alloc_kw, src.temperature_c, 0.0, 0.0, 1.0
                        )
                        record_flow(src.factory_id, dem.factory_id, dem.id, "internal_reuse", alloc_kw, src.temperature_c)

            # 3b. Inter-factory transfers sorted by demand priority, then minimum distance
            ordered_demands = sorted(
                [d for d in demands if remaining_demand_kw[d.id] > 1e-9],
                key=lambda d: (d.priority, -d.required_power_kw),
            )
            for dem in ordered_demands:
                dst_fac = factory_map[dem.factory_id]
                candidate_sources = []
                for src in sources:
                    if src.factory_id == dem.factory_id or remaining_source_kw[src.id] <= 1e-9:
                        continue
                    src_fac = factory_map[src.factory_id]
                    dist = euclidean_distance_3d_m(src_fac.coordinates, dst_fac.coordinates)
                    loss_frac = compute_pipe_loss_fraction(dist, settings.pipe_loss_per_100m_pct)
                    deliv_temp = compute_delivery_temperature_c(src.temperature_c, settings.ambient_temp_c, loss_frac)
                    if deliv_temp - settings.min_temp_approach_c >= dem.required_temperature_c:
                        candidate_sources.append((dist, -src.temperature_c, src, loss_frac, deliv_temp))

                candidate_sources.sort(key=lambda item: (item[0], item[1]))
                for dist, _, src, loss_frac, deliv_temp in candidate_sources:
                    need_kw = remaining_demand_kw[dem.id]
                    avail_kw = remaining_source_kw[src.id]
                    if need_kw <= 1e-9 or avail_kw <= 1e-9:
                        continue
                    max_sent_kw = need_kw / max(1e-6, 1.0 - loss_frac)
                    sent_kw = min(avail_kw, max_sent_kw)
                    transfer = calculate_pipe_transfer(
                        source=src,
                        demand=dem,
                        distance_m=dist,
                        pipe_loss_per_100m_pct=settings.pipe_loss_per_100m_pct,
                        min_temp_approach_c=settings.min_temp_approach_c,
                        allocated_power_kw=sent_kw,
                        duration_hours=dt,
                        ambient_temp_c=settings.ambient_temp_c,
                    )
                    remaining_source_kw[src.id] -= transfer.sent_power_kw
                    remaining_demand_kw[dem.id] = max(0.0, need_kw - transfer.delivered_power_kw)
                    transferred_sent_kwh += transfer.sent_energy_kwh
                    transferred_delivered_kwh += transfer.delivered_energy_kwh
                    transfer_losses_kwh += transfer.pipe_loss_kwh
                    step_transferred_sent_kwh += transfer.sent_energy_kwh
                    step_source_transfer_kw[src.id] += transfer.sent_power_kw

                    priority_score = max(0.1, 1.0 - (dem.priority - 1) * 0.15 - loss_frac)
                    record_allocation(
                        src,
                        "factory_transfer",
                        dem.id,
                        dst_fac.id,
                        transfer.sent_power_kw,
                        transfer.delivery_temp_c,
                        transfer.pipe_loss_kw,
                        dist,
                        priority_score,
                    )
                    record_flow(
                        src.factory_id,
                        dst_fac.id,
                        dem.id,
                        "inter_factory_transfer",
                        transfer.sent_power_kw,
                        src.temperature_c,
                        loss_frac,
                    )
                    t_key = (src.id, dem.id)
                    if t_key not in transfers_acc:
                        transfers_acc[t_key] = {"sent_kwh": 0.0, "deliv_kwh": 0.0, "loss_kwh": 0.0, "dist": dist}
                    transfers_acc[t_key]["sent_kwh"] += transfer.sent_energy_kwh
                    transfers_acc[t_key]["deliv_kwh"] += transfer.delivered_energy_kwh
                    transfers_acc[t_key]["loss_kwh"] += transfer.pipe_loss_kwh

        # 4. Route remaining surplus recoverable heat to Thermal Storage (charging) and ORC
        # Also compute unmet demand eligible for storage discharging (when storage temperature suffices)
        unmet_for_storage: list[tuple[HeatDemandData, float, float, float]] = []
        for dem in sorted(demands, key=lambda d: d.priority):
            need_kw = remaining_demand_kw[dem.id]
            if need_kw <= 1e-9:
                continue
            dst_fac = factory_map[dem.factory_id]
            dist = euclidean_distance_3d_m(storage_cfg.coordinates, dst_fac.coordinates)
            loss_frac = compute_pipe_loss_fraction(dist, settings.pipe_loss_per_100m_pct)
            deliv_temp = compute_delivery_temperature_c(
                storage_cfg.operating_temp_c, settings.ambient_temp_c, loss_frac
            )
            if deliv_temp - settings.min_temp_approach_c >= dem.required_temperature_c:
                unmet_for_storage.append((dem, need_kw, dist, loss_frac))

        total_discharge_req_kw = sum(need / max(1e-6, 1.0 - lf) for _, need, _, lf in unmet_for_storage)

        if not request.ai_allocations:
            # Candidate surplus sources for storage charging (requires delivery temp - approach >= operating_temp_c)
            # and fallback to ORC for lower-temperature or overflow streams
            for src in sorted(sources, key=lambda s: -s.temperature_c):
                surplus_kw = remaining_source_kw[src.id]
                if surplus_kw <= 1e-9:
                    continue
                src_fac = factory_map[src.factory_id]
                dist_st = euclidean_distance_3d_m(src_fac.coordinates, storage_cfg.coordinates)
                lf_st = compute_pipe_loss_fraction(dist_st, settings.pipe_loss_per_100m_pct)
                deliv_temp_st = compute_delivery_temperature_c(
                    src.temperature_c, settings.ambient_temp_c, lf_st
                )
                if deliv_temp_st - settings.min_temp_approach_c >= storage_cfg.operating_temp_c:
                    step_storage_charge_requests.append((src, surplus_kw, dist_st, lf_st, deliv_temp_st))
                else:
                    step_orc_requests.append((src, surplus_kw))

        # Execute storage charge within physical power and max_soc_pct capacity limits,
        # accounting for factory -> storage pipeline losses before the storage inlet.
        requested_tank_charge_kw = sum(
            req_sent * max(0.0, 1.0 - lf) for _, req_sent, _, lf, _ in step_storage_charge_requests
        )
        # Do not simultaneously charge and discharge needlessly unless AI requested explicit charging
        effective_discharge_req_kw = 0.0 if requested_tank_charge_kw > 1e-6 else total_discharge_req_kw

        storage_outcome = step_storage(
            storage_config=storage_cfg,
            current_energy_kwh=current_storage_energy,
            dt_hours=dt,
            requested_charge_kw=requested_tank_charge_kw,
            requested_discharge_kw=effective_discharge_req_kw,
        )
        current_storage_energy = storage_outcome.new_energy_kwh
        storage_charged_kwh += storage_outcome.accepted_charge_input_kwh
        storage_discharged_kwh += storage_outcome.delivered_discharge_kwh
        storage_losses_kwh += storage_outcome.total_loss_kwh

        # Attribute accepted tank input and pipe losses back to requesting sources; overflow goes to ORC/rejected
        accepted_tank_kw = storage_outcome.accepted_charge_input_kwh / dt
        if requested_tank_charge_kw > 1e-9:
            accept_ratio = min(1.0, accepted_tank_kw / requested_tank_charge_kw)
            for src, req_sent_pw, dist_st, lf_st, deliv_temp_st in step_storage_charge_requests:
                accepted_sent_pw = req_sent_pw * accept_ratio
                arriving_tank_pw = accepted_sent_pw * max(0.0, 1.0 - lf_st)
                pipe_loss_to_st_pw = accepted_sent_pw - arriving_tank_pw
                overflow_sent_pw = req_sent_pw - accepted_sent_pw
                if not request.ai_allocations:
                    remaining_source_kw[src.id] -= accepted_sent_pw
                if accepted_sent_pw > 1e-9:
                    step_source_storage_kw[src.id] += accepted_sent_pw
                    transferred_sent_kwh += pipe_loss_to_st_pw * dt
                    transfer_losses_kwh += pipe_loss_to_st_pw * dt
                    src_fac = factory_map[src.factory_id]
                    record_allocation(
                        src,
                        "thermal_storage",
                        storage_cfg.id,
                        None,
                        accepted_sent_pw,
                        deliv_temp_st,
                        pipe_loss_to_st_pw,
                        dist_st,
                        0.7,
                    )
                    record_flow(
                        src_fac.id,
                        None,
                        storage_cfg.id,
                        "to_storage",
                        accepted_sent_pw,
                        src.temperature_c,
                        lf_st,
                    )
                if overflow_sent_pw > 1e-9:
                    step_orc_requests.append((src, overflow_sent_pw))
                    if request.ai_allocations:
                        # Overflow from AI storage allocation becomes available for ORC/rejected
                        remaining_source_kw[src.id] += overflow_sent_pw

        # Record storage discharge flows to factories (accounting for storage-to-factory pipe losses)
        if storage_outcome.delivered_discharge_kwh > 1e-9 and effective_discharge_req_kw > 1e-9:
            discharged_kw = storage_outcome.delivered_discharge_kwh / dt
            rem_discharge = discharged_kw
            for dem, need_kw, _, loss_frac in unmet_for_storage:
                if rem_discharge <= 1e-9:
                    break
                max_sent_from_storage = need_kw / max(1e-6, 1.0 - loss_frac)
                sent_from_storage_kw = min(rem_discharge, max_sent_from_storage)
                delivered_to_fac_kw = sent_from_storage_kw * (1.0 - loss_frac)
                discharge_pipe_loss_kw = sent_from_storage_kw - delivered_to_fac_kw
                rem_discharge -= sent_from_storage_kw
                storage_delivered_to_factory_kwh += power_kw_to_energy_kwh(delivered_to_fac_kw, dt)
                storage_discharge_pipe_losses_kwh += power_kw_to_energy_kwh(discharge_pipe_loss_kw, dt)
                transfer_losses_kwh += power_kw_to_energy_kwh(discharge_pipe_loss_kw, dt)
                remaining_demand_kw[dem.id] = max(0.0, remaining_demand_kw[dem.id] - delivered_to_fac_kw)
                dst_fac = factory_map[dem.factory_id]
                record_flow(
                    dst_fac.id,
                    dst_fac.id,
                    storage_cfg.id,
                    "from_storage",
                    sent_from_storage_kw,
                    storage_cfg.operating_temp_c,
                    loss_frac,
                )

        # 5. Route eligible remaining heat to ORC (accounting for factory -> ORC pipe losses & cooling)
        orc_candidates: list[tuple[HeatSourceData, float, float, float, float]] = []
        if orc_cfg.is_enabled:
            for src, req_sent_pw in step_orc_requests:
                if req_sent_pw <= 1e-9:
                    continue
                src_fac = factory_map[src.factory_id]
                dist_orc = euclidean_distance_3d_m(src_fac.coordinates, orc_cfg.coordinates)
                lf_orc = compute_pipe_loss_fraction(dist_orc, settings.pipe_loss_per_100m_pct)
                deliv_temp_orc = compute_delivery_temperature_c(
                    src.temperature_c, settings.ambient_temp_c, lf_orc
                )
                if deliv_temp_orc >= orc_cfg.min_input_temp_c and deliv_temp_orc > settings.ambient_temp_c:
                    orc_candidates.append((src, req_sent_pw, dist_orc, lf_orc, deliv_temp_orc))

        total_arriving_orc_kw = sum(
            req_sent * max(0.0, 1.0 - lf) for _, req_sent, _, lf, _ in orc_candidates
        )
        if total_arriving_orc_kw >= orc_cfg.min_thermal_input_kw and orc_candidates:
            weighted_temp_c = (
                sum(deliv_t * (req_sent * max(0.0, 1.0 - lf)) for _, req_sent, _, lf, deliv_t in orc_candidates)
                / total_arriving_orc_kw
            )
            # Feed up to max_thermal_input_kw into ORC evaporator; excess stays rejected
            orc_feed_kw = min(total_arriving_orc_kw, orc_cfg.max_thermal_input_kw)
            orc_scale = orc_feed_kw / total_arriving_orc_kw
            orc_outcome = simulate_orc_detailed(
                orc_config=orc_cfg,
                thermal_input_kw=orc_feed_kw,
                source_temp_c=weighted_temp_c,
                duration_hours=dt,
                ambient_temp_c=settings.ambient_temp_c,
            )
            orc_thermal_input_kwh += orc_outcome.summary.thermal_input_kwh
            electricity_generated_kwh += orc_outcome.summary.net_electricity_kwh
            orc_rejected_heat_kwh += orc_outcome.summary.rejected_heat_kwh
            step_electricity_kwh += orc_outcome.summary.net_electricity_kwh
            last_orc_status = orc_outcome.summary.operating_status

            for src, req_sent_pw, dist_orc, lf_orc, deliv_temp_orc in orc_candidates:
                used_sent_pw = req_sent_pw * orc_scale
                arriving_orc_pw = used_sent_pw * max(0.0, 1.0 - lf_orc)
                pipe_loss_to_orc_pw = used_sent_pw - arriving_orc_pw
                if used_sent_pw > 1e-9:
                    remaining_source_kw[src.id] = max(0.0, remaining_source_kw[src.id] - used_sent_pw)
                    step_source_orc_kw[src.id] += used_sent_pw
                    transferred_sent_kwh += pipe_loss_to_orc_pw * dt
                    transfer_losses_kwh += pipe_loss_to_orc_pw * dt
                    src_fac = factory_map[src.factory_id]
                    record_allocation(
                        src,
                        "orc_unit",
                        orc_cfg.id,
                        None,
                        used_sent_pw,
                        deliv_temp_orc,
                        pipe_loss_to_orc_pw,
                        dist_orc,
                        0.6,
                    )
                    record_flow(
                        src_fac.id,
                        None,
                        orc_cfg.id,
                        "to_orc",
                        used_sent_pw,
                        src.temperature_c,
                        lf_orc,
                    )

        # 6. Any unallocated recoverable heat is rejected to ambient (verified against double-allocation)
        for src in sources:
            rej_kw = calculate_unallocated_recoverable_heat_kw(
                recoverable_power_kw=initial_source_recoverable_kw[src.id],
                internal_reuse_kw=step_source_internal_kw[src.id],
                transferred_sent_kw=step_source_transfer_kw[src.id],
                storage_charged_kw=step_source_storage_kw[src.id],
                orc_input_kw=step_source_orc_kw[src.id],
            )
            if rej_kw > 1e-9:
                rej_kwh = power_kw_to_energy_kwh(rej_kw, dt)
                rejected_heat_kwh += rej_kwh
                step_rejected_kwh += rej_kwh
                record_allocation(
                    src, "rejected", None, None, rej_kw, settings.ambient_temp_c, 0.0, 0.0, 0.0
                )
                record_flow(src.factory_id, None, None, "rejected", rej_kw, src.temperature_c)

        timestep_series.append(
            SimulationTimestepData(
                hour_index=step_idx,
                recoverable_heat_kwh=step_recoverable_kwh,
                internal_reuse_kwh=step_internal_kwh,
                transferred_heat_kwh=step_transferred_sent_kwh,
                storage_soc_pct=storage_outcome.soc_pct,
                electricity_generated_kwh=step_electricity_kwh,
                rejected_heat_kwh=step_rejected_kwh,
            )
        )

    # Materialize aggregated allocations & transfers
    allocations: list[HeatAllocationData] = []
    for (src_id, target_type, target_id, target_fac_id), acc in allocations_acc.items():
        energy = acc["energy_kwh"]
        if energy <= 1e-9:
            continue
        src = source_map[src_id]
        allocations.append(
            _make_allocation(
                source=src,
                target_type=target_type,
                target_id=target_id,
                target_factory_id=target_fac_id,
                allocated_power_kw=energy / settings.duration_hours,
                dt_hours=settings.duration_hours,
                delivered_temp_c=acc["weighted_temp"] / energy,
                transfer_loss_kw=acc["loss_kwh"] / settings.duration_hours,
                distance_m=acc["distance_m"],
                priority_score=acc["priority_score"],
            )
        )

    transfers: list[HeatTransferData] = []
    for (src_id, dem_id), acc in transfers_acc.items():
        src = source_map[src_id]
        dem = demand_map[dem_id]
        sent_kwh = acc["sent_kwh"]
        deliv_kwh = acc["deliv_kwh"]
        loss_kwh = acc["loss_kwh"]
        dist = acc["dist"]
        loss_frac = loss_kwh / sent_kwh if sent_kwh > 1e-9 else 0.0
        deliv_temp = compute_delivery_temperature_c(src.temperature_c, settings.ambient_temp_c, loss_frac)
        t_status: TransferStatus = (
            "idle"
            if sent_kwh <= 1e-6
            else ("degraded" if loss_frac > 0.10 or deliv_temp - settings.min_temp_approach_c < dem.required_temperature_c else "active")
        )
        transfers.append(
            HeatTransferData(
                id=uuid4(),
                source_factory_id=src.factory_id,
                destination_factory_id=dem.factory_id,
                source_id=src.id,
                demand_id=dem.id,
                sent_power_kw=sent_kwh / settings.duration_hours,
                delivered_power_kw=deliv_kwh / settings.duration_hours,
                pipe_loss_kw=loss_kwh / settings.duration_hours,
                sent_energy_kwh=sent_kwh,
                delivered_energy_kwh=deliv_kwh,
                pipe_loss_kwh=loss_kwh,
                distance_m=dist,
                supply_temp_c=src.temperature_c,
                delivery_temp_c=deliv_temp,
                status=t_status,
            )
        )

    useful_thermal_kwh = internal_reuse_kwh + transferred_delivered_kwh + storage_delivered_to_factory_kwh
    energy_savings_usd = (
        useful_thermal_kwh * settings.fuel_price_usd_per_kwh_thermal
        + electricity_generated_kwh * settings.electricity_price_usd_per_kwh
    )
    co2_avoided_kg = (
        useful_thermal_kwh * settings.co2_emission_factor_kg_per_kwh_thermal
        + electricity_generated_kwh * settings.co2_emission_factor_kg_per_kwh_electric
    )

    raw_balance = EnergyBalanceData(
        total_waste_heat_kwh=total_waste_heat_kwh,
        total_recoverable_heat_kwh=total_recoverable_heat_kwh,
        unrecoverable_heat_kwh=unrecoverable_heat_kwh,
        internal_reuse_kwh=internal_reuse_kwh,
        transferred_heat_sent_kwh=transferred_sent_kwh,
        transferred_heat_delivered_kwh=transferred_delivered_kwh,
        transfer_losses_kwh=transfer_losses_kwh,
        storage_charged_kwh=storage_charged_kwh,
        storage_discharged_kwh=storage_discharged_kwh,
        storage_losses_kwh=storage_losses_kwh,
        storage_net_delta_kwh=current_storage_energy - initial_storage_energy,
        orc_thermal_input_kwh=orc_thermal_input_kwh,
        electricity_generated_kwh=electricity_generated_kwh,
        orc_rejected_heat_kwh=orc_rejected_heat_kwh,
        rejected_heat_kwh=rejected_heat_kwh,
        conservation_residual_kwh=0.0,
        is_balanced=True,
        energy_savings_usd=energy_savings_usd,
        co2_avoided_kg=co2_avoided_kg,
    )
    verified_balance = verify_energy_balance(
        raw_balance,
        storage_delivered_to_factory_kwh=storage_delivered_to_factory_kwh,
        storage_discharge_pipe_losses_kwh=storage_discharge_pipe_losses_kwh,
    )

    final_fill_pct = float(np.clip((current_storage_energy / cap) * 100.0, 0.0, 100.0))
    storage_summary = StorageSimulationSummaryData(
        storage_id=storage_cfg.id,
        initial_energy_kwh=initial_storage_energy,
        final_energy_kwh=current_storage_energy,
        fill_pct=final_fill_pct,
        total_charged_kwh=storage_charged_kwh,
        total_discharged_kwh=storage_discharged_kwh,
        total_losses_kwh=storage_losses_kwh,
    )

    avg_orc_eff = (
        float(np.clip((electricity_generated_kwh / orc_thermal_input_kwh) * 100.0, 0.0, 45.0))
        if orc_thermal_input_kwh > 1e-9
        else 0.0
    )
    orc_summary = ORCSimulationSummaryData(
        orc_id=orc_cfg.id,
        operating_status=last_orc_status if orc_thermal_input_kwh > 1e-9 else ("offline" if not orc_cfg.is_enabled else "standby"),
        thermal_input_kwh=orc_thermal_input_kwh,
        net_electricity_kwh=electricity_generated_kwh,
        rejected_heat_kwh=orc_rejected_heat_kwh,
        average_efficiency_pct=avg_orc_eff,
    )

    now = datetime.now(timezone.utc)
    visualization: VisualizationDataModel | None = None
    if request.include_visualization:
        vis_factories = [
            Factory3DNodeData(
                factory_id=fac.id,
                name=fac.name,
                factory_type=fac.factory_type,
                coordinates=fac.coordinates,
                waste_heat_kw=factory_waste_kwh[fac.id] / settings.duration_hours,
                demand_kw=factory_demand_kwh[fac.id] / settings.duration_hours,
                status="active" if (factory_waste_kwh[fac.id] > 0 or factory_demand_kwh[fac.id] > 0) else "idle",
            )
            for fac in factory_map.values()
        ]

        vis_flows: list[VisualizationFlowData] = []
        for (src_fac_id, dst_fac_id, dst_entity_id, flow_type), acc in flow_acc.items():
            energy = acc["energy_kwh"]
            if energy <= 1e-9:
                continue
            power_kw = energy / settings.duration_hours
            avg_temp_c = acc["weighted_temp"] / energy
            src_coords = factory_map[src_fac_id].coordinates

            if flow_type == "to_storage":
                dst_coords = storage_cfg.coordinates
                effective_dst_fac = None
            elif flow_type == "from_storage":
                src_coords = storage_cfg.coordinates
                dst_coords = factory_map[dst_fac_id].coordinates if dst_fac_id else storage_cfg.coordinates
                effective_dst_fac = dst_fac_id
            elif flow_type == "to_orc":
                dst_coords = orc_cfg.coordinates
                effective_dst_fac = None
            elif flow_type == "rejected":
                # Ambient stack coordinates elevated above source factory
                dst_coords = type(src_coords)(
                    x_m=src_coords.x_m,
                    y_m=src_coords.y_m + 35.0,
                    z_m=src_coords.z_m,
                )
                effective_dst_fac = None
            elif dst_fac_id and dst_fac_id in factory_map:
                dst_coords = factory_map[dst_fac_id].coordinates
                effective_dst_fac = dst_fac_id
            else:
                dst_coords = src_coords
                effective_dst_fac = None

            flow_status = (
                "loss_warning"
                if acc["max_loss_frac"] > 0.10
                else ("active" if power_kw > 1.0 else "idle")
            )
            vis_flows.append(
                VisualizationFlowData(
                    flow_id=uuid4(),
                    source_factory_id=src_fac_id,
                    destination_factory_id=effective_dst_fac,
                    destination_entity_id=dst_entity_id,
                    heat_flow_power_kw=power_kw,
                    flow_type=flow_type,
                    flow_status=flow_status,
                    source_coordinates=src_coords,
                    destination_coordinates=dst_coords,
                    temperature_c=avg_temp_c,
                )
            )

        visualization = VisualizationDataModel(
            simulation_id=request.simulation_id,
            timestamp=now,
            storage_fill_pct=final_fill_pct,
            storage_energy_kwh=current_storage_energy,
            storage_coordinates=storage_cfg.coordinates,
            orc_operating_status=orc_summary.operating_status,
            orc_electrical_output_kw=electricity_generated_kwh / settings.duration_hours,
            orc_coordinates=orc_cfg.coordinates,
            factories=vis_factories,
            flows=vis_flows,
        )

    return SimulationResultData(
        simulation_id=request.simulation_id,
        scenario_name=request.scenario_name,
        status="completed",
        created_at=now,
        settings=settings,
        energy_balance=verified_balance,
        allocations=allocations,
        transfers=transfers,
        storage_state=storage_summary,
        orc_state=orc_summary,
        timestep_series=timestep_series,
        visualization=visualization,
    )
