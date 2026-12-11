# ThermalCraft

[![CI](https://github.com/AryanNShah01/thermalcraft/actions/workflows/ci.yml/badge.svg)](https://github.com/AryanNShah01/thermalcraft/actions/workflows/ci.yml)

A design studio for passive-solar shelters in extreme cold, high-altitude regions such as Ladakh. A user picks a
site, the weather, a shelter shape and wall materials, and gets an **ANSYS finite-element thermal solve** of that
design: how warm the inside stays with no active heating, where the heat escapes, and what to change next.

Built for **Smart India Hackathon 2026** by team **ChaiLogic 2.0** (problem statement 26051, *Software Based Model
Development for Design of Area Specific Shelter for Thermal Comfort Maintenance*).
**Prototype video:** [youtu.be/ZrBsMU2ruFo](https://youtu.be/ZrBsMU2ruFo)

![Results page: inside vs outside temperature, efficiency score, automated summary and a 3D heat-flow view](docs/screenshots/results.png)

| Design studio | Daily temperature, sunlight and heat-loss charts |
| --- | --- |
| ![Inputs for site, weather, shape, openings and materials beside an interactive 3D shelter](docs/screenshots/design-studio.png) | ![24-hour inside and outside temperature, hourly sunlight captured, and heat loss by surface](docs/screenshots/results-charts.png) |

*Screenshots were taken without ANSYS installed, so they show the clearly labelled fallback estimate. The video
shows the app running with ANSYS.*

---

## Why this problem

Ladakh gets some of the strongest sunshine in India, yet winter nights fall to −20 °C and below, and most
shelters are heated with fuel. Passive-solar buildings already work there: SECMOL's rammed-earth school in Leh stays
far warmer than the outside air with no fuel at all. But such designs are usually reached by trial and error. The
idea behind ThermalCraft is to let planners and builders test a design before anything is built.

## What it does

- **Design studio:** choose the region (Ladakh/Leh, Siachen, Spiti, Kaza), live or historical weather, the shape
  (dome, house or vault), size, orientation, doors and windows, and wall materials. There are 6 presets (rammed
  earth, sun-dried mud brick, stone masonry, PU foam, PCM, insulated composite), stackable into composite walls,
  or you can enter your own material's properties. A 3D model updates as you edit.
- **Real simulation on demand:** nothing runs until you click *Run Simulation*. With ANSYS available, each run is a
  real 3D finite-element solve in ANSYS Mechanical APDL, taking about 10–20 seconds.
- **Results page:** inside vs outside temperature, an efficiency score, heat loss split across roof, walls and
  floor, and doors and windows, sunlight captured, a 3D heat-flow view, and a "why this score?" breakdown showing
  the formula with that run's numbers.
- **Plain-language summary:** Gemini writes a summary with ranked suggestions, falling back to a second Gemini
  model and then to a rule-based summary if no key is set or a call fails.
- **Compare & History:** ranks 108 shape × orientation × material combinations for the site using a quick
  estimator, and keeps a history of the simulations you have actually run (SQLite).

## Architecture

```mermaid
flowchart LR
    UI["React + Vite + Three.js<br/>(port 5173)"] -- REST --> NODE["Node.js + Express API<br/>(port 4000)"]
    NODE --> WX["Open-Meteo<br/>live + historical weather"]
    NODE --> GEM["Gemini summary<br/>(+ rule-based fallback)"]
    NODE --> HIST[("SQLite<br/>run history")]
    NODE -- "POST /simulate" --> PY["Python FastAPI service<br/>(port 8000)"]
    PY -- "PyMAPDL (gRPC)" --> ANSYS["ANSYS Mechanical APDL<br/>3D SOLID87 thermal solve"]
    NODE -. "ANSYS unreachable" .-> EST["Formula-based estimator<br/>(labelled as estimated)"]
```

### How a simulation works

1. **Inputs to physics.** The FastAPI service turns the request into a physics model: it computes the sun's
   position for the site and date, splits measured irradiance into direct and diffuse parts, and works out the
   sunlight landing on each wall direction. It also builds per-layer material properties and the window and door
   areas.
2. **ANSYS solve.** PyMAPDL builds the shelter envelope as a 3D mesh of SOLID87 (10-node tetrahedral) elements.
   It applies outside convection that depends on orientation and sunshine (sol-air) and inside convection to the
   room air, and runs a **steady-state** thermal solve. The room air is modelled as one well-mixed node whose heat
   balance (people, equipment, sun through glass, ventilation) is solved together with the envelope.
3. **Energy-balance check.** Heat flow through every boundary is integrated directly from the solution, and the
   engine checks that heat in equals heat out (First Law). This confirms the solve is internally consistent; it
   is not a comparison against measured data.
4. **Results.**
   - The **mean inside temperature** and the **heat flow per surface** come straight from the solve.
   - The **24-hour inside-temperature curve** is an approximation: a daily wave around the solved mean, damped
     and delayed according to the wall's thermal resistance. It is not a transient (time-stepped) simulation.
   - The **efficiency score** is the percentage by which the design's heat loss per degree of temperature
     difference is lower than a reference shelter measured with the same engine (a plain 25 cm concrete/stone
     box with no insulation, in Leh weather). It is relative to that reference, not an absolute efficiency.
   - **Sunlight captured** is a simple estimate from irradiance and floor area.

### When ANSYS is not available

If the FastAPI service or ANSYS is unreachable, or `SIMULATION_MODE=mock` is set, the server uses a formula-based
estimator instead. Its results are deterministic for the same inputs but are **not physics solves**. The Results
page says so explicitly ("Estimated result — the ANSYS service wasn't reachable"). The 108-design comparison
always uses this estimator, because running 108 ANSYS solves live would take too long.

## Project structure

```
client/                     React + Vite dashboard
  src/components/input/     site and weather, shape and size, openings, materials
  src/components/output/    3D shelter model (Three.js / react-three-fiber), comparison
  src/components/results/   score, automated summary, heat-flow view, charts, "why this score"
server/                     Node.js + Express API
  routes/api.js             REST endpoints
  services/                 weather, ANSYS client, estimator, analysis, summary, history, result schema
  mockData/                 materials, regions and climate presets used by the estimator
  schema.md                 public API contract
  tests/                    integration test of the full result pipeline
Ansys simulation/           Python FastAPI service and ANSYS physics engine
  api/                      /health and /simulate, solar geometry, material assembly, scoring
  engine/                   geometry, materials, boundary conditions, solver, result extraction
  tests/                    engine unit tests (need a local ANSYS installation)
  reports/                  ANSYS research studies, phases 1-7 (see below)
docs/integration/           API contract between the Node server and the simulation service
```

### ANSYS research studies (`Ansys simulation/reports`)

Before the app's engine was built, the team worked through a series of ANSYS studies: conduction and composite
walls, convection and solar radiation, internal heat and 3D heat flow, transient behaviour, passive ventilation
and cooling devices, phase-change materials and Trombe walls, and a multi-objective design search. These are
standalone studies with their own scripts and figures. The app uses the steady-state 3D engine described above,
not every technique explored in them.

## Running it

**Requirements:** Node.js 22.5 or newer (the server uses the built-in `node:sqlite`). For real simulations you
also need Python 3.12+ and a local ANSYS Mechanical APDL installation (the Student edition works).

**1. Simulation service** (optional; skip it to run on the estimator)
```bash
cd "Ansys simulation"
python -m pip install "ansys-mapdl-core>=0.74.1" "fastapi>=0.141.1" "uvicorn>=0.52.4"
python -m uvicorn api.main:app --port 8000
```
Check `http://localhost:8000/health` reports `"ansys_available": true`.

**2. API server**
```bash
cd server
npm install
cp .env.example .env      # optional: add GEMINI_API_KEY for AI-written summaries
npm run dev               # or: SIMULATION_MODE=mock npm run dev  (never calls ANSYS)
```

**3. Web app**
```bash
cd client
npm install
npm run dev
```
Open http://localhost:5173.

## Tests

| What | Command | Runs in CI |
| --- | --- | --- |
| Full result pipeline and schema check (uses the estimator when ANSYS is absent) | `cd server && npm test` | Yes |
| Frontend production build | `cd client && npm run build` | Yes |
| Python syntax check of the simulation service | `python -m compileall "Ansys simulation/api" "Ansys simulation/engine"` | Yes |
| Physics engine unit tests | `cd "Ansys simulation" && python -m unittest tests/test_simulation.py` | No, needs ANSYS |
| Standalone physics check | `cd "Ansys simulation" && python run_simulation.py` | No, needs ANSYS |

## Known limitations

- Each design is solved at steady state; the daily temperature curve is an approximation, not a transient solve.
- The efficiency score is relative to one reference shelter in Leh weather, and the reference must be re-measured
  if the engine's physics changes.
- The 108-design comparison and every result without ANSYS use the formula-based estimator, not a solve.
- In estimator mode the efficiency score and the "energy saved" figure are computed separately and can differ;
  with ANSYS they are the same number.
- Results have not been validated against temperatures measured in real shelters.

## Team

ThermalCraft was built by team ChaiLogic 2.0 for Smart India Hackathon 2026.

| Member | Main contributions |
| --- | --- |
| [Aryan Shah](https://github.com/AryanNShah01) | Dashboard and UX, 3D shelter models, live and historical weather, results page and score explainer, AI summary, material library, and the rewrite of the ANSYS engine's room-air heat balance, solar geometry and energy-balance check |
| [@DjbroMan](https://github.com/DjbroMan) | ANSYS research studies (phases 1-6) and the original ANSYS physics engine and simulation package |
| [@aravkhetwani](https://github.com/aravkhetwani) | Features from the pitch deck across the server services and dashboard |
