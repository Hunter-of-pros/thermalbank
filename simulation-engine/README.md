# Thermal Simulation Engine Module (Member 4)

**Owner**: Member 4 — 3D & Thermal Simulation Development
**Owned Path**: `simulation-engine/`

## Responsibilities
- Heat recovery, recovery loss, and unrecovered heat calculations (`recovery.py`).
- Pipeline heat transfer, configurable transfer efficiency, and temperature compatibility (`transfer.py`).
- Thermal energy storage charging, discharging, SoC tracking, and standby losses (`storage.py`).
- ORC electricity generation and condenser heat rejection (`orc.py`).
- Unallocated & non-overlapping rejected heat accounting (`rejected_heat.py`).
- Global energy conservation verification (`energy_balance.py`).
- Top-level `run_simulation()` orchestrator emitting `VisualizationDataModel` (`simulation.py`).

## Strict Rules
1. Conform strictly to [`shared/contracts/simulation-contract.md`](../shared/contracts/simulation-contract.md).
2. Always enforce `abs(conservation_residual_kwh) <= 1e-3`.
3. Never exceed `HeatSource.recoverable_power_kw` or `StorageConfiguration` capacity/SoC bounds.

## Setup & Testing
```bash
cd simulation-engine
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

# Run with pytest (inside venv) or built-in unittest:
pytest
python3 -m unittest discover -s tests -p "test_simulation_engine.py" -v
```
