"""Inter-factory heat transfer and pipeline loss module (owned by Member 4)."""

from .contracts import HeatDemandData, HeatSourceData, HeatTransferData


def calculate_pipe_transfer(
    source: HeatSourceData,
    demand: HeatDemandData,
    distance_m: float,
    pipe_loss_per_100m_pct: float,
    min_temp_approach_c: float,
    allocated_power_kw: float,
    duration_hours: float,
) -> HeatTransferData:
    """Compute delivered power/energy and thermal pipeline losses."""
    raise NotImplementedError("Member 4 implements pipe heat transfer physics here.")
