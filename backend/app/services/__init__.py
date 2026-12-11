"""Service orchestration layer (owned by Member 2).

Services load PostgreSQL state and invoke:
- simulation-engine (`thermalbank_engine.simulation.run_simulation`)
- ai-engine (`matching`, `optimization`, `forecasting`, `recommendations`)
"""
