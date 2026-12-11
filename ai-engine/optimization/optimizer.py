"""Smart heat allocation optimization using Google OR-Tools (owned by Member 3)."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import UUID, uuid4

from contracts import (
    AIOptimizeResultData,
    FactoryData,
    HeatAllocationProposal,
    HeatDemandData,
    HeatSourceData,
    OptimizationObjective,
    RecommendationData,
)
from matching.matcher import calculate_distance_m, check_temperature_compatibility


def _get_setting(obj: Any, key: str, default: float) -> float:
    if isinstance(obj, dict):
        val = obj.get(key, default)
    else:
        val = getattr(obj, key, default)
    return float(val) if val is not None else default


def optimize_heat_allocation(
    factories: list[FactoryData],
    heat_sources: list[HeatSourceData],
    heat_demands: list[HeatDemandData],
    storage_config: dict[str, Any],
    orc_config: dict[str, Any],
    settings: dict[str, Any],
    objective: OptimizationObjective = "maximize_savings",
) -> AIOptimizeResultData:
    """Produce constrained HeatAllocation proposals without double-allocating any source."""
    now = datetime.now(timezone.utc)
    opt_id = uuid4()

    min_temp_approach_c = _get_setting(settings, "min_temp_approach_c", 10.0)
    max_distance_m = _get_setting(settings, "max_distance_m", 2000.0)
    pipe_loss_per_100m_pct = _get_setting(settings, "pipe_loss_per_100m_pct", 1.5)
    duration_hours = _get_setting(settings, "duration_hours", 24.0)
    heat_value_usd = _get_setting(settings, "heat_value_usd_per_kwh", 0.045)
    elec_price_usd = _get_setting(settings, "electricity_price_usd_per_kwh", 0.12)
    co2_thermal = _get_setting(settings, "co2_emission_factor_kg_per_kwh_thermal", 0.22)
    co2_electric = _get_setting(settings, "co2_emission_factor_kg_per_kwh_electric", 0.45)

    storage_max_charge_kw = _get_setting(storage_config, "max_charge_rate_kw", 0.0)
    storage_capacity_kwh = _get_setting(storage_config, "capacity_kwh", 0.0)
    storage_initial_soc = _get_setting(storage_config, "initial_soc", 0.5)
    storage_max_soc = _get_setting(storage_config, "max_soc", 0.95)
    storage_available_kwh = max(0.0, (storage_max_soc - storage_initial_soc) * storage_capacity_kwh)
    storage_power_cap_kw = min(
        storage_max_charge_kw,
        storage_available_kwh / max(duration_hours, 1e-6),
    )

    orc_min_temp_c = _get_setting(orc_config, "min_source_temp_c", 90.0)
    orc_max_input_kw = _get_setting(orc_config, "max_thermal_input_kw", 0.0)
    orc_eta = _get_setting(orc_config, "nominal_efficiency", 0.14)

    factory_map: dict[UUID, FactoryData] = {f.id: f for f in factories}
    active_sources = [
        s for s in heat_sources
        if s.is_active and s.recoverable_power_kw * s.availability_factor > 0.0
        and s.factory_id in factory_map and factory_map[s.factory_id].is_active
    ]
    active_demands = [
        d for d in heat_demands
        if d.is_active and d.required_power_kw > 0.0
        and d.factory_id in factory_map and factory_map[d.factory_id].is_active
    ]

    try:
        from ortools.linear_solver import pywraplp
        solver = pywraplp.Solver.CreateSolver("GLOP")
    except (ImportError, OSError):
        pywraplp = None  # type: ignore[assignment]
        solver = None
    allocations: list[HeatAllocationProposal] = []
    solver_status: str = "optimal"
    objective_value = 0.0

    if solver is not None and active_sources:
        x_sd: dict[tuple[UUID, UUID], Any] = {}
        x_stor: dict[UUID, Any] = {}
        x_orc: dict[UUID, Any] = {}
        pair_meta: dict[tuple[UUID, UUID], tuple[float, float]] = {}

        for s in active_sources:
            src_fac = factory_map[s.factory_id]
            cap_kw = s.recoverable_power_kw * s.availability_factor

            for d in active_demands:
                dst_fac = factory_map[d.factory_id]
                is_ok, _ = check_temperature_compatibility(
                    s.temperature_c, d.required_temperature_c, min_temp_approach_c, d.max_temperature_c
                )
                if not is_ok:
                    continue
                dist_m = calculate_distance_m(src_fac, dst_fac)
                if dist_m > max_distance_m:
                    continue
                loss_pct = min(100.0, (dist_m / 100.0) * pipe_loss_per_100m_pct) if dist_m > 0.0 else 0.0
                pair_meta[(s.id, d.id)] = (dist_m, loss_pct)
                x_sd[(s.id, d.id)] = solver.NumVar(0.0, cap_kw, f"x_{s.id}_{d.id}")

            if storage_power_cap_kw > 0.0:
                x_stor[s.id] = solver.NumVar(0.0, min(cap_kw, storage_power_cap_kw), f"x_stor_{s.id}")
            if orc_max_input_kw > 0.0 and s.temperature_c >= orc_min_temp_c:
                x_orc[s.id] = solver.NumVar(0.0, min(cap_kw, orc_max_input_kw), f"x_orc_{s.id}")

        # Constraint 1: No dual allocation per source
        for s in active_sources:
            cap_kw = s.recoverable_power_kw * s.availability_factor
            vars_for_s = [x_sd[(s.id, d.id)] for d in active_demands if (s.id, d.id) in x_sd]
            if s.id in x_stor:
                vars_for_s.append(x_stor[s.id])
            if s.id in x_orc:
                vars_for_s.append(x_orc[s.id])
            if vars_for_s:
                solver.Add(solver.Sum(vars_for_s) <= cap_kw)

        # Constraint 2: Demand satisfaction upper bound
        for d in active_demands:
            terms = []
            for s in active_sources:
                if (s.id, d.id) in x_sd:
                    _, loss_pct = pair_meta[(s.id, d.id)]
                    terms.append(x_sd[(s.id, d.id)] * (1.0 - loss_pct / 100.0))
            if terms:
                solver.Add(solver.Sum(terms) <= d.required_power_kw)

        # Constraint 3: Storage & ORC global caps
        if x_stor:
            solver.Add(solver.Sum(list(x_stor.values())) <= storage_power_cap_kw)
        if x_orc:
            solver.Add(solver.Sum(list(x_orc.values())) <= orc_max_input_kw)

        # Objective
        obj = solver.Objective()
        for (s_id, d_id), var in x_sd.items():
            _, loss_pct = pair_meta[(s_id, d_id)]
            delivery_eff = 1.0 - loss_pct / 100.0
            if objective == "maximize_savings":
                coeff = delivery_eff * heat_value_usd * duration_hours
            elif objective == "minimize_co2":
                coeff = delivery_eff * co2_thermal * duration_hours
            else:
                coeff = delivery_eff * duration_hours
            obj.SetCoefficient(var, coeff)

        for s_id, var in x_stor.items():
            if objective == "maximize_savings":
                coeff = 0.85 * heat_value_usd * duration_hours
            elif objective == "minimize_co2":
                coeff = 0.85 * co2_thermal * duration_hours
            else:
                coeff = 0.85 * duration_hours
            obj.SetCoefficient(var, coeff)

        for s_id, var in x_orc.items():
            if objective == "maximize_savings":
                coeff = orc_eta * elec_price_usd * duration_hours
            elif objective == "minimize_co2":
                coeff = orc_eta * co2_electric * duration_hours
            else:
                coeff = orc_eta * duration_hours
            obj.SetCoefficient(var, coeff)

        obj.SetMaximization()
        status = solver.Solve()

        if status in (pywraplp.Solver.OPTIMAL, pywraplp.Solver.FEASIBLE):
            solver_status = "optimal" if status == pywraplp.Solver.OPTIMAL else "feasible"
            objective_value = float(obj.Value())

            src_map = {s.id: s for s in active_sources}
            for (s_id, d_id), var in x_sd.items():
                val_kw = float(var.solution_value())
                if val_kw <= 1e-6:
                    continue
                s = src_map[s_id]
                dist_m, loss_pct = pair_meta[(s_id, d_id)]
                loss_kw = val_kw * (loss_pct / 100.0)
                target_type = "internal_reuse" if s.factory_id == next(d.factory_id for d in active_demands if d.id == d_id) else "factory_transfer"
                dst_fac_id = next(d.factory_id for d in active_demands if d.id == d_id)
                allocations.append(
                    HeatAllocationProposal(
                        id=uuid4(),
                        source_id=s_id,
                        source_factory_id=s.factory_id,
                        target_type=target_type,
                        target_id=d_id,
                        target_factory_id=dst_fac_id,
                        allocated_power_kw=round(val_kw, 4),
                        allocated_energy_kwh=round(val_kw * duration_hours, 4),
                        source_temp_c=s.temperature_c,
                        delivered_temp_c=round(s.temperature_c - (loss_pct * 0.2), 2),
                        transfer_loss_kw=round(loss_kw, 4),
                        distance_m=round(dist_m, 2),
                        priority_score=100.0 if target_type == "internal_reuse" else 85.0,
                    )
                )

            for s_id, var in x_stor.items():
                val_kw = float(var.solution_value())
                if val_kw <= 1e-6:
                    continue
                s = src_map[s_id]
                allocations.append(
                    HeatAllocationProposal(
                        id=uuid4(),
                        source_id=s_id,
                        source_factory_id=s.factory_id,
                        target_type="thermal_storage",
                        target_id=None,
                        target_factory_id=None,
                        allocated_power_kw=round(val_kw, 4),
                        allocated_energy_kwh=round(val_kw * duration_hours, 4),
                        source_temp_c=s.temperature_c,
                        delivered_temp_c=s.temperature_c,
                        transfer_loss_kw=0.0,
                        distance_m=0.0,
                        priority_score=70.0,
                    )
                )

            for s_id, var in x_orc.items():
                val_kw = float(var.solution_value())
                if val_kw <= 1e-6:
                    continue
                s = src_map[s_id]
                allocations.append(
                    HeatAllocationProposal(
                        id=uuid4(),
                        source_id=s_id,
                        source_factory_id=s.factory_id,
                        target_type="orc_unit",
                        target_id=None,
                        target_factory_id=None,
                        allocated_power_kw=round(val_kw, 4),
                        allocated_energy_kwh=round(val_kw * duration_hours, 4),
                        source_temp_c=s.temperature_c,
                        delivered_temp_c=s.temperature_c,
                        transfer_loss_kw=0.0,
                        distance_m=0.0,
                        priority_score=60.0,
                    )
                )
        else:
            solver_status = "fallback_heuristic"

    if solver is None or solver_status == "fallback_heuristic":
        solver_status = "fallback_heuristic"
        allocations = []
        remaining_source_kw = {s.id: s.recoverable_power_kw * s.availability_factor for s in active_sources}
        remaining_demand_kw = {d.id: d.required_power_kw for d in active_demands}

        # 1. Internal reuse, then factory transfer
        for is_internal in (True, False):
            for d in sorted(active_demands, key=lambda x: -x.priority):
                if remaining_demand_kw[d.id] <= 1e-6:
                    continue
                dst_fac = factory_map[d.factory_id]
                for s in active_sources:
                    if (s.factory_id == d.factory_id) != is_internal:
                        continue
                    avail = remaining_source_kw[s.id]
                    if avail <= 1e-6:
                        continue
                    is_ok, _ = check_temperature_compatibility(
                        s.temperature_c, d.required_temperature_c, min_temp_approach_c, d.max_temperature_c
                    )
                    if not is_ok:
                        continue
                    dist_m = calculate_distance_m(factory_map[s.factory_id], dst_fac)
                    if dist_m > max_distance_m:
                        continue
                    loss_pct = min(100.0, (dist_m / 100.0) * pipe_loss_per_100m_pct) if dist_m > 0.0 else 0.0
                    eff = max(1e-6, 1.0 - loss_pct / 100.0)
                    alloc_kw = min(avail, remaining_demand_kw[d.id] / eff)
                    if alloc_kw <= 1e-6:
                        continue
                    remaining_source_kw[s.id] -= alloc_kw
                    remaining_demand_kw[d.id] -= alloc_kw * eff
                    allocations.append(
                        HeatAllocationProposal(
                            id=uuid4(),
                            source_id=s.id,
                            source_factory_id=s.factory_id,
                            target_type="internal_reuse" if is_internal else "factory_transfer",
                            target_id=d.id,
                            target_factory_id=d.factory_id,
                            allocated_power_kw=round(alloc_kw, 4),
                            allocated_energy_kwh=round(alloc_kw * duration_hours, 4),
                            source_temp_c=s.temperature_c,
                            delivered_temp_c=round(s.temperature_c - (loss_pct * 0.2), 2),
                            transfer_loss_kw=round(alloc_kw * (loss_pct / 100.0), 4),
                            distance_m=round(dist_m, 2),
                            priority_score=100.0 if is_internal else 85.0,
                        )
                    )

        # 2. Thermal storage
        rem_stor = storage_power_cap_kw
        for s in active_sources:
            if rem_stor <= 1e-6:
                break
            alloc_kw = min(remaining_source_kw[s.id], rem_stor)
            if alloc_kw <= 1e-6:
                continue
            remaining_source_kw[s.id] -= alloc_kw
            rem_stor -= alloc_kw
            allocations.append(
                HeatAllocationProposal(
                    id=uuid4(),
                    source_id=s.id,
                    source_factory_id=s.factory_id,
                    target_type="thermal_storage",
                    target_id=None,
                    target_factory_id=None,
                    allocated_power_kw=round(alloc_kw, 4),
                    allocated_energy_kwh=round(alloc_kw * duration_hours, 4),
                    source_temp_c=s.temperature_c,
                    delivered_temp_c=s.temperature_c,
                    transfer_loss_kw=0.0,
                    distance_m=0.0,
                    priority_score=70.0,
                )
            )

        # 3. ORC unit
        rem_orc = orc_max_input_kw
        for s in active_sources:
            if rem_orc <= 1e-6:
                break
            if s.temperature_c < orc_min_temp_c:
                continue
            alloc_kw = min(remaining_source_kw[s.id], rem_orc)
            if alloc_kw <= 1e-6:
                continue
            remaining_source_kw[s.id] -= alloc_kw
            rem_orc -= alloc_kw
            allocations.append(
                HeatAllocationProposal(
                    id=uuid4(),
                    source_id=s.id,
                    source_factory_id=s.factory_id,
                    target_type="orc_unit",
                    target_id=None,
                    target_factory_id=None,
                    allocated_power_kw=round(alloc_kw, 4),
                    allocated_energy_kwh=round(alloc_kw * duration_hours, 4),
                    source_temp_c=s.temperature_c,
                    delivered_temp_c=s.temperature_c,
                    transfer_loss_kw=0.0,
                    distance_m=0.0,
                    priority_score=60.0,
                )
            )

        objective_value = sum(a.allocated_energy_kwh * heat_value_usd for a in allocations)

    recommendations: list[RecommendationData] = []
    if allocations:
        total_energy = sum(a.allocated_energy_kwh for a in allocations)
        affected_factories = list({a.source_factory_id for a in allocations})
        recommendations.append(
            RecommendationData(
                id=uuid4(),
                category="heat_matching",
                severity="opportunity",
                title=f"Optimized {len(allocations)} heat allocation pathways ({objective})",
                description=(
                    f"LP solver ({solver_status}) allocated {total_energy:.1f} kWh across "
                    f"internal reuse, inter-factory transfer, storage, and ORC."
                ),
                affected_factory_ids=affected_factories,
                estimated_heat_recovery_kwh=round(total_energy, 2),
                estimated_cost_savings_usd=round(total_energy * heat_value_usd, 2),
                estimated_co2_reduction_kg=round(total_energy * co2_thermal, 2),
                confidence_score=0.92 if solver_status == "optimal" else 0.78,
                recommended_action={"objective": objective, "allocation_count": len(allocations)},
                created_at=now,
            )
        )

    return AIOptimizeResultData(
        optimization_id=opt_id,
        solver_status=solver_status,  # type: ignore[arg-type]
        objective_value=round(objective_value, 4),
        allocations=allocations,
        recommendations=recommendations,
        generated_at=now,
    )
