# ThermalBank

AI-powered industrial waste heat intelligence, simulation, and optimization platform.

> **Project Status**: Development Foundation & Contract Architecture Complete. All four team members can develop in parallel against the shared contracts in `shared/contracts/`.

## Monorepo Layout

- [`frontend/src/`](file:///Users/apple/Desktop/thermalbank/frontend/README.md) — Member 1 (React, Vite, TypeScript, Tailwind CSS, shadcn/ui, Recharts)
- [`frontend/src/digital-twin/`](file:///Users/apple/Desktop/thermalbank/frontend/src/digital-twin/README.md) — Member 4 (Three.js, React Three Fiber, Drei)
- [`backend/`](file:///Users/apple/Desktop/thermalbank/backend/README.md) — Member 2 (FastAPI, PostgreSQL, SQLAlchemy, Pydantic)
- [`ai-engine/`](file:///Users/apple/Desktop/thermalbank/ai-engine/README.md) — Member 3 (Python, NumPy, Pandas, Scikit-learn, OR-Tools)
- [`simulation-engine/`](file:///Users/apple/Desktop/thermalbank/simulation-engine/README.md) — Member 4 (Python, NumPy thermal physics & energy balance)
- [`shared/`](file:///Users/apple/Desktop/thermalbank/shared/contracts/openapi.yaml) — Central OpenAPI 3.1 contract, module contracts, generated TypeScript types, and simulated sample data
- [`docs/`](file:///Users/apple/Desktop/thermalbank/docs/ARCHITECTURE.md) — Architecture, file ownership, integration guide, API docs, and Git workflow

## Quick Start

1. **Copy environment template**:
   ```bash
   cp .env.example .env
   ```
2. **Validate all contracts and sample data**:
   ```bash
   python3 shared/scripts/validate_contracts.py
   ```
3. **Start services with Docker Compose** (once module implementations are added):
   ```bash
   docker compose up --build
   ```

## Essential Documentation

- [System Architecture](file:///Users/apple/Desktop/thermalbank/docs/ARCHITECTURE.md)
- [Team Assignments](file:///Users/apple/Desktop/thermalbank/docs/TEAM_ASSIGNMENTS.md)
- [File Ownership & Rules](file:///Users/apple/Desktop/thermalbank/docs/FILE_OWNERSHIP.md)
- [API Documentation](file:///Users/apple/Desktop/thermalbank/docs/API_DOCUMENTATION.md)
- [Module Integration Guide](file:///Users/apple/Desktop/thermalbank/docs/INTEGRATION_GUIDE.md)
- [Development & Git Workflow](file:///Users/apple/Desktop/thermalbank/docs/DEVELOPMENT_WORKFLOW.md)
