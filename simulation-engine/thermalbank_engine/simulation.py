"""Top-level simulation orchestrator (owned by Member 4)."""

from .contracts import SimulationEngineInput, SimulationResultData


def run_simulation(request: SimulationEngineInput) -> SimulationResultData:
    """Execute end-to-end conserved thermal simulation and emit VisualizationDataModel."""
    raise NotImplementedError("Member 4 implements full simulation orchestration here.")
