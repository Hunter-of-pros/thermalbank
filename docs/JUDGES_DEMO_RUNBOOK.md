# ThermalBank — Judges Demonstration Runbook

> **Data Provenance Note:** The pre-seeded baseline park facilities (`Atlas Cement Works (Simulated)`, `Vanguard Steel Mill (Simulated)`, `LoomCraft Textiles (Simulated)`, `FreshPeak Foods (Simulated)`) use representative engineering parameters rather than live plant SCADA telemetry feeds. Users can also create and modify plant parameters dynamically, while the thermodynamic simulation engine, energy-balance validator, AI matching/optimization, PostgreSQL/SQLite persistence, and 3D Digital Twin execute live calculations in real time.

---

## 1. Pre-Demo Preparation (2 Minutes Before Presenting)

### If Using Cloud Deployment (Vercel + Neon)
1. **Verify Vercel API & Neon connectivity** before presenting:
   ```bash
   curl -s https://thermalbank-kappa.vercel.app/api/v1/health
   ```
2. Confirm `"status": "healthy"` and `"database": "connected"`.

### Local SQLite Offline Fallback (No Internet / Docker Needed)
Use this immediately if venue Wi-Fi drops or Vercel/Neon is unavailable (`backend/thermalbank.db` already preserves your seeded database):

**Terminal 1 — Backend:**
```bash
cd backend
DATABASE_URL=sqlite:///./thermalbank.db ENVIRONMENT=development AUTO_INIT_DB=true AUTO_SEED_DEMO_DATA=true \
  PYTHONPATH=.:../simulation-engine:../ai-engine \
  .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm run dev
```

*(Verify `http://127.0.0.1:8000/api/v1/health` returns `200` and open `http://localhost:5173`.)*

---

## 2. Key Demo URLs
- **Overview & Park Digital Twin:** `/` (`http://localhost:5173/` or `https://thermalbank-kappa.vercel.app/`)
- **Factories Registry:** `/factories`
- **Simulation Runner & 3D Scene:** `/simulation`
- **Thermal Storage Telemetry:** `/thermal-storage`
- **ORC Electricity Generation:** `/orc-energy`
- **AI Insights & Forecast:** `/ai-insights`
- **Analytics & Comparison:** `/analytics`
- **Live OpenAPI Docs:** `http://127.0.0.1:8000/api/v1/docs` (or `https://thermalbank-kappa.vercel.app/api/v1/docs`)

---

## 3. Recommended Live Judges Walkthrough (3–4 Minutes)

### Step 1: Industrial Ecosystem (`/factories` -> `/`)
- Show the **4 simulated facilities**:
  - **Atlas Cement Works (Simulated)** — rotary kiln exhaust (`340 °C`, `1,800 kW` waste heat / `1,350 kW` recoverable).
  - **Vanguard Steel Mill (Simulated)** — EAF off-gas (`420 °C`, `1,500 kW` waste heat / `1,100 kW` recoverable).
  - **LoomCraft Textiles (Simulated)** & **FreshPeak Foods (Simulated)** — low/medium-temperature process demands (`145 °C` & `110 °C`).

### Step 2: Run Recommended Simulation (`/simulation`)
- Keep all 4 active factories selected with:
  - **Scenario Name:** `Judges Live Demo — Cost Optimization`
  - **Duration:** `24` hours (`timestep_hours: 1.0`, `ambient_temp_c: 28 °C`)
  - **Optimization Mode:** `cost_minimization` (AI-optimized allocation -> validated by the Python physics engine)
- Click **Run Simulation**.

### Step 3: Explain Dashboard & Energy Conservation
Highlight that **every kWh is strictly accounted for** (`is_balanced: true`):
- **Waste Heat Recovery:** Gross exhaust minus unrecoverable heat (stack minimum approach / availability factor).
- **Internal Reuse & Inter-Facility Transfer:** Cement and Steel waste heat supplies Textile (`145 °C`) and Food (`110 °C`) demands with distance-based pipeline thermal losses deducted once.
- **Thermal Energy Storage (`Central Molten Salt Bank`, `320 °C`):** Charges only from sources satisfying Second-Law minimum temperature approach (`>= 320 + 15 °C`, so Steel at `420 °C` charges it cleanly), discharges during off-shift/peak hours, and tracks standby losses.
- **ORC Unit (`Central ORC Turbine Unit 1`):** Converts remaining high-grade surplus above ambient + minimum input temperature (`120 °C`) into net electricity minus parasitic load, explicitly accounting for condenser rejected heat.
- **Rejected Heat:** Residual heat below usable temperature/capacity limits—never double-counted or dropped.

### Step 4: Showcase 3D Digital Twin & Interactive Fullscreen
1. In the **3D Digital Twin** panel on `/simulation` (or `/`), click **Enter Fullscreen**.
2. Click individual factories (**Atlas Cement Works**, **LoomCraft Textiles**), the **Molten Salt Storage Tank** (fill level tracks simulation SOC %), and the **ORC Turbine** (spins only when generating electricity).
3. Open the **Fullscreen Run Controls**, switch optimization mode (e.g., `rule_based` vs `co2_minimization`) or adjust duration (e.g., `4` hours vs `24` hours), re-run directly inside fullscreen, and observe the live overlay KPIs, pipe flow particle speeds, storage fill %, and ORC rotor update from the exact same `SimulationResult`.
4. Press `Escape` to return cleanly to the dashboard.

### Step 5: Show AI Engine Transparency (`/ai-insights`)
- Show AI heat matching candidates, engineering recommendations, and demand forecast (pointing out transparently that when no historical SCADA time series is supplied, the forecaster identifies its schedule-capacity baseline model `schedule_capacity_baseline_v1`).

---

## 4. Troubleshooting During Live Demo

| Symptom | Cause | Fast Fix |
| --- | --- | --- |
| Intermittent `502`/`503` or slow initial request | Vercel serverless cold start or transient upstream timeout | Wait a few seconds and click **Retry**; GET requests auto-retry cleanly |
| `DEMO_MUTATION_DISABLED` (`403`) when trying to edit a factory | Protected public-demo mode (`DEMO_PROTECT_MUTATIONS=true`) is enabled | Set `DEMO_PROTECT_MUTATIONS=false` (editable mode) in Vercel and redeploy, or send `X-Demo-Admin-Key`; Simulations, AI & Analytics remain enabled in both modes |
| Venue internet fails completely | Network outage | Run **Local SQLite Offline Fallback** commands in Section 1 (`backend/thermalbank.db` works 100% offline) |
