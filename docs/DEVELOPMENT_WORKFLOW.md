# ThermalBank Git & Parallel Development Workflow

## 1. Branch Strategy

| Branch | Purpose | Who Commits |
| :--- | :--- | :--- |
| `main` | Protected integration branch; always passes contract checks | Merged via reviewed PRs only |
| `feature/frontend` | UI layout, pages, Recharts, API integration | Member 1 |
| `feature/backend` | FastAPI routes, SQLAlchemy models, PostgreSQL, Pydantic | Member 2 |
| `feature/ai-engine` | Heat matching, optimization, forecasting, recommendations | Member 3 |
| `feature/simulation-3d` | Thermal physics (`simulation-engine`) & 3D Digital Twin | Member 4 |

## 2. Rules

1. **No direct unfinished commits to `main`.**
2. Each member works exclusively on their assigned branch and inside their owned directories.
3. All integration into `main` happens through Pull Requests with at least one peer review.
4. **Shared contract changes** (`shared/contracts/*`, `shared/types/*`) require a dedicated contract PR approved by affected members, followed by rebasing/merging `main` into feature branches.
5. Run `python3 shared/scripts/validate_contracts.py` before opening any PR.
6. Use Conventional Commits (`feat(backend): ...`, `fix(simulation): ...`, `docs(contracts): ...`).
7. Document any breaking schema changes in the PR description and `shared/contracts/openapi.yaml` changelog/version.

## 3. Example Git Commands for Each Member

### Initial Clone & Setup (All Members)
```bash
git clone https://github.com/Hunter-of-pros/thermalbank.git
cd thermalbank
```

### Member 1 (`feature/frontend`)
```bash
git checkout -b feature/frontend origin/feature/frontend || git checkout -b feature/frontend
# Work only in frontend/src/ (excluding frontend/src/digital-twin/)
git add frontend/src/components frontend/src/pages frontend/src/services
git commit -m "feat(frontend): add factory dashboard and simulation trigger"
git push -u origin feature/frontend
```

### Member 2 (`feature/backend`)
```bash
git checkout -b feature/backend origin/feature/backend || git checkout -b feature/backend
# Work only in backend/
git add backend/
git commit -m "feat(backend): implement factory CRUD endpoints and SQLAlchemy models"
git push -u origin feature/backend
```

### Member 3 (`feature/ai-engine`)
```bash
git checkout -b feature/ai-engine origin/feature/ai-engine || git checkout -b feature/ai-engine
# Work only in ai-engine/
git add ai-engine/
git commit -m "feat(ai): implement constrained MILP heat allocation optimizer"
git push -u origin feature/ai-engine
```

### Member 4 (`feature/simulation-3d`)
```bash
git checkout -b feature/simulation-3d origin/feature/simulation-3d || git checkout -b feature/simulation-3d
# Work only in simulation-engine/ and frontend/src/digital-twin/
git add simulation-engine/ frontend/src/digital-twin/
git commit -m "feat(sim-3d): implement energy balance solver and 3D flow animations"
git push -u origin feature/simulation-3d
```

### Syncing Feature Branch with `main`
```bash
git fetch origin
git rebase origin/main
python3 shared/scripts/validate_contracts.py
```
