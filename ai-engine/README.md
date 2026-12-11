# AI/ML & Optimization Module (Member 3)

**Owner**: Member 3 — AI/ML & Optimization Development
**Owned Path**: `ai-engine/`

## Responsibilities
- Heat-source & demand compatibility matching (`matching/`).
- Constrained allocation optimization (`optimization/`).
- Heat demand forecasting (`forecasting/`).
- Intelligent recommendations (`recommendations/`).

## Strict Rules
1. Conform strictly to [`shared/contracts/ai-contract.md`](../shared/contracts/ai-contract.md).
2. Never allocate more power from a `HeatSource` than its `recoverable_power_kw * availability_factor`.
3. Never write to PostgreSQL directly or re-implement physical storage/ORC equations.

## Setup & Testing
```bash
cd ai-engine
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
pytest
```
