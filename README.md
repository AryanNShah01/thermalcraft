# ThermalCraft — Passive Thermal Shelter Design Studio

> **Smart India Hackathon (SIH 2026)**
> A passive-solar shelter design platform for extreme, high-altitude cold climates (e.g. Ladakh, down to −20°C). Built so that non-engineers can design a shelter and get a real, physically simulated answer for how warm it stays — no active heating.

Every result on screen is produced by a **real ANSYS Mechanical APDL (2026 R1 / v26.1)** finite-element thermal solve, run live through PyMAPDL and a FastAPI microservice — not a lookup table, not a mock formula (though a formulaic fallback exists for when ANSYS isn't available). Inputs are backed by **live weather data** (Open-Meteo) for the actual site, and results are explained both with a step-by-step physics breakdown and an **AI-generated plain-language summary** (Gemini).

---

## 1. What it does

- **Design Studio** — pick a region (Ladakh, Siachen, Spiti, Kaza), live or historical weather, shelter shape (dome / house / vault), size, orientation, doors/windows, and wall materials (6 real material presets used in Ladakh construction, stackable into composite walls, or type in your own material's properties). A live 3D model updates as you edit inputs; nothing simulates until you explicitly click **Run Simulation**.
- **Results page** — opens automatically once a run finishes. Shows the efficiency score, a plain-language headline, an AI-generated summary with ranked optimization suggestions, a live 3D **heat-flow visualization** (particles sized by the solved watts leaving each surface, sun positioned by real solar geometry for the site/date/orientation), 24-hour temperature/solar/heat-loss charts, and a full **"why this score?"** breakdown showing the exact formula with this run's real numbers plugged in.
- **Compare & History** — instantly ranks 108 shape × orientation × material combinations for the current site using a fast heuristic estimator (not a real solve — real ANSYS runs are ~10–20s each, too slow to run all 108 live), and keeps a history of every simulation you've actually run.

---

## 2. System Architecture

```text
┌─────────────────────────────────────────────────────────┐
│               React Dashboard (Port 5173)                │
│    Vite + Tailwind + Three.js (@react-three/fiber) +      │
│    Recharts — Design Studio / Results / Compare tabs      │
└───────────────────────────┬───────────────────────────────┘
                            │ HTTP (/api/run-simulation, /api/simulation-result,
                            │       /api/climate, /api/analysis, /api/summary, ...)
                            ▼
┌─────────────────────────────────────────────────────────┐
│            Node.js Express Server (Port 4000)             │
│  - config.js (SIMULATION_MODE="ansys-live" | "mock")      │
│  - services/weatherService.js  (live + historical weather,│
│    Open-Meteo forecast + archive APIs)                    │
│  - services/ansysClient.js     (FastAPI HTTP client)       │
│  - services/analysisService.js (physics-grounded score     │
│    explanation, rated factors, suggestions)                │
│  - services/summaryService.js  (Gemini AI summary, with    │
│    a rule-based fallback if no key / call fails)            │
│  - services/resultAdapter.js   (frozen schema enforcement) │
│  - services/simulationService.js (engine dispatcher)       │
└───────────────────────────┬───────────────────────────────┘
                            │ HTTP (POST /simulate, GET /health)
                            ▼
┌─────────────────────────────────────────────────────────┐
│       Python FastAPI Microservice (Port 8000)              │
│  - Ansys simulation/api/main.py    (REST API)               │
│  - Ansys simulation/api/service.py (real solar geometry,    │
│    material assembly, efficiency-score calibration)         │
│  - Ansys simulation/engine/physics_engine.py (solver)        │
└───────────────────────────┬───────────────────────────────┘
                            │ gRPC via PyMAPDL
                            ▼
┌─────────────────────────────────────────────────────────┐
│            ANSYS Mechanical APDL (v26.1)                   │
│  - SOLID87 10-node quadratic tetrahedral envelope mesh      │
│  - Well-mixed room-air heat balance (not meshed as a solid) │
│    coupled to inner surfaces by film convection             │
│  - Orientation-aware sol-air convection per exterior face    │
│  - Windows/doors modelled explicitly (U-value + solar gain)  │
│  - Exact boundary heat via surface integration, not FSUM     │
│  - First Law energy-balance audit (verified to 0.0% residual)│
└─────────────────────────────────────────────────────────┘
```

---

## 3. Project Structure

```text
SIH_2026/
├── client/                     # React + Vite frontend dashboard
│   ├── src/
│   │   ├── api/client.js       # HTTP client talking to the Node backend
│   │   ├── context/SimulationContext.jsx  # All app state (inputs, result, loading)
│   │   └── components/
│   │       ├── input/          # Where & When, Shape & Size, Openings, Materials
│   │       ├── output/         # 3D viewport, Design Studio view, charts
│   │       └── results/        # Results page: score hero, AI summary,
│   │                           # heat-flow 3D view, "why this score" breakdown
│   └── package.json
│
├── server/                     # Node.js Express API & orchestration layer
│   ├── config.js                # Port, simulation mode, ANSYS service URL
│   ├── routes/api.js            # API route handlers
│   ├── .env.example             # Copy to .env and set GEMINI_API_KEY
│   ├── services/
│   │   ├── weatherService.js    # Live + historical weather (Open-Meteo)
│   │   ├── ansysClient.js       # HTTP client to the Python FastAPI service
│   │   ├── analysisService.js   # Physics-grounded score explanation
│   │   ├── summaryService.js    # Gemini AI summary + rule-based fallback
│   │   ├── resultAdapter.js     # Enforces the frozen public schema
│   │   └── simulationService.js # Engine dispatcher (ANSYS live / mock)
│   ├── mockData/                # Material library, region list, mock fallback
│   ├── schema.md                # Frozen public API contract
│   └── index.js                 # Server entrypoint (Port 4000)
│
├── "Ansys simulation"/          # Standalone ANSYS FEA engine & microservice
│   ├── api/                     # FastAPI microservice (Port 8000)
│   │   ├── main.py              # /health and /simulate
│   │   ├── schemas.py           # Pydantic request/response models
│   │   └── service.py           # Real solar geometry, material assembly,
│   │                            # efficiency-score reference calibration
│   ├── engine/                  # Physics engine
│   │   ├── physics_preprocessor.py # Orientation-aware sol-air, wall/roof R-values
│   │   ├── geometry_engine.py      # 3D glued envelope geometry
│   │   ├── material_manager.py     # Per-layer thermal properties, PCM enthalpy
│   │   ├── boundary_conditions.py  # Exterior + interior Robin convection
│   │   ├── surface_integration.py  # Exact boundary heat integration
│   │   ├── solver_pipeline.py      # SOLID87 meshing & solve
│   │   ├── result_extractor.py     # Energy-balance audit, vertical profile
│   │   └── physics_engine.py       # run_simulation() — solves the well-mixed
│   │                                # room-air balance around the FEA envelope
│   ├── tests/test_simulation.py
│   ├── run_simulation.py        # Standalone physics verification script
│   └── README.md                # Dedicated engine documentation
│
└── docs/integration/            # Integration documentation & API contracts
```

---

## 4. Quick Start

Three services, three terminals. Order matters a little — the ANSYS service should be up before you run a simulation from the frontend, but the frontend and Node backend can start in any order.

### 1. Python FastAPI Simulation Microservice (Port 8000)
```bash
cd "Ansys simulation"
python -m pip install "ansys-mapdl-core>=0.74.1" "fastapi>=0.141.1" "uvicorn>=0.52.4"
python -m uvicorn api.main:app --host 0.0.0.0 --port 8000
```
Requires a local ANSYS Mechanical APDL install (Student edition works) — PyMAPDL auto-detects it. *Health check: `http://localhost:8000/health`* — confirm it reports `"ansys_available": true`.

### 2. Node.js Express API Server (Port 4000)
```bash
cd server
npm install
cp .env.example .env   # then fill in GEMINI_API_KEY (free, from aistudio.google.com/apikey)
npm run dev
```
The Gemini key is optional — without it, the Results page shows a rule-based summary instead of an AI-written one, everything else works the same. *Test: `http://localhost:4000/api/materials`*

### 3. React Frontend Dashboard (Port 5173)
```bash
cd client
npm install
npm run dev
```
Open **`http://localhost:5173`**.

---

## 5. Simulation Modes

Controlled via the `SIMULATION_MODE` environment variable in `server/`:

| Mode | Behavior | Use case |
| :--- | :--- | :--- |
| `ansys-live` *(default)* | Calls the FastAPI microservice and runs a real 3D `SOLID87` FEA solve in ANSYS MAPDL (~10–20s). Falls back to the formulaic estimator automatically if ANSYS is unreachable. | Live demos, judging, anywhere ANSYS is installed. |
| `mock` | Returns the fast formulaic estimator directly, with a simulated 1–2s delay, without calling Python at all. | Offline development, machines without an ANSYS license. |

```powershell
# Windows PowerShell
$env:SIMULATION_MODE="mock"; npm run dev
```

---

## 6. Verification & Testing

**Node ↔ ANSYS integration test:**
```bash
cd server
npm test
```

**Python physics engine unit tests:**
```bash
cd "Ansys simulation"
python -m unittest tests/test_simulation.py
```

**Standalone physics sanity check** (prints solved temperatures/energy balance without going through the API):
```bash
cd "Ansys simulation"
python run_simulation.py
```

---

## 7. Public API Contract

Full detail in [`server/schema.md`](server/schema.md). Key endpoints:

- `GET /api/materials` — the material library (density, conductivity, specific heat, thickness per preset).
- `GET /api/climate?region=&season=&dateRange=` — live or historical weather for a site (`dateRange=live` for real-time; other values select a historical week).
- `GET /api/simulation-result` / `POST /api/run-simulation` — run a simulation. Accepts `materialCombo`, `orientation`, `size`, `shape`, `region`, `season`, `dateRange`, `openings`, `climateOverride`, `customMaterial`.
- `GET /api/compare?region=&season=&size=&openings=` — ranks all shape × orientation × material combinations for a site (fast estimator, not a live ANSYS sweep).
- `GET /api/history?limit=` — recently persisted runs (SQLite).
- `POST /api/analysis` — physics-grounded explanation of a result: the exact score formula with real numbers, plus rated factors (U-value, thermal mass, orientation, air leakage, etc.).
- `POST /api/summary` — AI-generated plain-language summary and optimization suggestions (Gemini, with an automatic rule-based fallback).

### Frozen simulation-result shape
```json
{
  "id": "rammed-earth_south_medium_dome",
  "source": "ansys-live",
  "insideTemp": { "hours": [0, 1, "...", 23], "values": [24.2, 23.9, "..."] },
  "ambientTemp": { "hours": [0, 1, "...", 23], "values": [7.3, 6.8, "..."] },
  "solarEnergy": { "hours": [0, 1, "...", 23], "valuesKwh": [0, 0, "..."] },
  "totalSolarKwh": 3.3,
  "heatFlow": { "roofW": -55.5, "wallW": 389.8, "openingsW": 373.7 },
  "efficiencyScore": 30,
  "mostEfficientCombo": "Dome + South + Insulated Composite + PCM",
  "energySavedPercent": 30,
  "verticalProfile": [{ "heightFrac": 0.05, "tempC": 22.1 }],
  "rawPhysics": {
    "execution_time_seconds": 13.74,
    "u_effective_w_m2k": 0.822,
    "energy_balance_residual_pct": 0.0,
    "energy_balance_conserved": true
  }
}
```
`heatFlow.roofW` can be **negative** — that's a real result, not an error: a strongly sunlit roof can gain more heat than it loses. The dashboard labels this explicitly as "gaining heat" rather than showing a bare negative number.

---

## 8. License & Hackathon Context

Built for the **Smart India Hackathon (SIH 2026)** — High Altitude Passive Thermal Shelter Design problem statement (PS ID 26051), Team ChaiLogic 2.0.
All thermal calculations follow the First Law of Thermodynamics; the physics engine's own energy-balance audit is verified to 0.0% residual on live runs.
