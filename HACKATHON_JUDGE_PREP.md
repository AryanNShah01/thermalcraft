# ThermalCraft — Hackathon Judging Guide

**Smart India Hackathon 2026 · PS ID 26051 · Team ChaiLogic 2.0**
**Software-Based Model for Design of Area-Specific Shelter for Thermal Comfort Maintenance**

This document is written for the judging round. It covers the full project
workflow, the tech stack and why each piece was chosen, the data/database
layer, scalability, future scope, and a long anticipated Q&A so the team can
answer confidently under pressure — including the honest state of the ANSYS
integration.

---

## 1. Elevator Pitch (30 seconds)

Ladakh gets more solar energy than almost anywhere in India (1900–2100
kWh/m²/year, 300+ cloud-free days) but conventional shelters waste nearly
all of it overnight, falling close to the brutal outside temperature by
dawn. **ThermalCraft** is a simulation-driven design tool: a user picks a
region, a shelter shape/size/orientation, and wall materials (including
composite layers like rammed-earth + PCM), and the system predicts inside
temperature over 24 hours, solar energy captured, and heat lost through the
envelope — then automatically sweeps 84 design combinations to recommend
the most thermally efficient one. The goal is to replace "build it and see"
with "simulate it and know," so shelters in extreme cold can stay warm
using the sun they already receive, cutting dependence on fossil-fuel
heating.

---

## 2. End-to-End Workflow

```
1. User picks Region + Season
   → GET /api/regions, GET /api/climate
   → Real historical climate data (Open-Meteo archive API), not invented numbers
   → Falls back to elevation-derived estimate if offline

2. User defines Shelter Design
   → Shape (Rectangular / Dome / Vault), Size preset, Orientation
   → Openings: door count, window count, ventilation level (Low/Med/High ACH)

3. User builds the Wall Material stack
   → Pick from a 4-material library (Rammed Earth, PU Foam, PCM, Insulated Composite)
   → Stack multiple layers for composite walls (e.g. Rammed Earth + PCM)
   → Each material carries real thermal properties: thickness, density,
     thermal conductivity, heat capacity

4. User can override any climate reading
   → Avg Temp / Solar Irradiance / Wind Speed / Cloud Cover are editable,
     not just read-only — types in a custom on-site reading if they have one

5. User clicks "Run Simulation"
   → POST /api/run-simulation with the full parameter set
   → Node backend tries a live ANSYS FEA solve first, falls back automatically
     if unavailable (see §7 — this is the honest, current state)
   → Result persisted to SQLite run history

6. Dashboard renders results
   → 3D shelter view recolors as a live thermal heatmap (with real
     floor-to-roof vertical stratification when ANSYS is live)
   → Inside vs. outside temperature (24h), solar energy captured (24h + total
     kWh), heat flow breakdown (roof/wall/openings, W and %), efficiency score

7. Optimization & Comparison tab
   → Sweeps 3 shapes × 4 orientations × 7 material combos = 84 configurations
   → Scores every one with the same model used for the single result
   → Returns a ranked list and a genuinely computed "best design" —
     not a hardcoded placeholder

8. User iterates
   → Changes material / shape / size / orientation / openings
   → Watches the efficiency score and comparison ranking respond live
   → Converges on the most thermally efficient, region-specific passive design
```

---

## 3. System Architecture

```
┌─────────────────────────────────────────────────────────┐
│  React Dashboard (Vite, port 5173)                       │
│  Tailwind CSS · Three.js/React-Three-Fiber · Recharts    │
└───────────────────────────┬───────────────────────────────┘
                             │ REST (JSON) — frozen public contract
                             ▼
┌─────────────────────────────────────────────────────────┐
│  Node.js + Express API (port 4000)                        │
│  - routes/api.js            → 7 public endpoints           │
│  - services/simulationService.js → dispatcher + mock model │
│  - services/resultAdapter.js     → enforces frozen schema  │
│  - services/ansysClient.js       → talks to FastAPI, w/    │
│                                     health check + fallback │
│  - services/weatherService.js    → live climate (Open-Meteo)│
│  - services/optimizationService.js → 84-config sweep       │
│  - services/historyService.js    → SQLite persistence      │
└───────────────────────────┬───────────────────────────────┘
                             │ REST (JSON) — internal contract
                             ▼
┌─────────────────────────────────────────────────────────┐
│  Python FastAPI Microservice (port 8000)                  │
│  - PyMAPDL-driven ANSYS Mechanical APDL physics engine     │
│  - SOLID87 tetrahedral thermal FEA, Robin convection,      │
│    Sol-Air multi-orientation solar loading, energy balance │
└─────────────────────────────────────────────────────────┘
```

The dashboard **never talks to ANSYS directly** — it only ever calls the
Node API, and the Node API's response shape is frozen (documented in
`server/schema.md`) regardless of which layer actually produced the numbers.
That's the core architectural decision explained in §6.

---

## 4. Tech Stack — and *why* each piece

| Layer | Choice | Why |
|---|---|---|
| Frontend framework | **React 19 + Vite** | Component reuse across input panels/output cards; Vite gives near-instant hot reload, critical for iterating fast in a hackathon timeline. |
| Styling | **Tailwind CSS** | Utility classes let us hit a consistent dark-engineering-dashboard look fast without hand-writing a CSS file per component; easy to keep the palette consistent across ~20 components. |
| 3D visualization | **Three.js via React-Three-Fiber** | The 3D thermal heatmap is the single most persuasive part of the demo — turning a temperature number into a visual gradient people understand instantly. R3F lets the 3D scene be written as React components, sharing state with the rest of the app instead of a separate imperative Three.js codebase. |
| Charts | **Recharts** | Lightweight, React-native, themeable to match the dark UI; no separate charting DSL to learn. |
| Animation | **Framer Motion** | Smooth add/remove transitions when building composite wall layers — makes the material-stacking interaction feel intentional, not janky. |
| Backend API | **Node.js + Express** | Same language as the frontend (JavaScript everywhere) — faster to build and debug under time pressure; Express's middleware model made it trivial to add CORS, JSON parsing, and route composition as features grew. Non-blocking I/O suits an API that's mostly orchestrating calls to other services (ANSYS, weather) rather than doing heavy CPU work itself. |
| Physics engine language | **Python + FastAPI** | PyMAPDL (the official ANSYS Mechanical APDL Python client) only exists for Python — there was no way around this for a *real* FEA solve. FastAPI was chosen over Flask for built-in async support, automatic OpenAPI/Swagger docs, and Pydantic request/response validation (so a malformed request fails fast with a clear error instead of crashing the solver). |
| Simulation engine | **ANSYS Mechanical APDL (PyMAPDL)** | Industry-standard FEA — SOLID87 quadratic tetrahedral thermal elements, Robin convection boundary conditions, multi-orientation Sol-Air solar loading, and a first-law energy balance check (Q_in ≈ Q_out) to self-verify each solve. This is what makes the "simulation" in the problem statement real physics, not a guess. |
| "Database" | **SQLite via Node's built-in `node:sqlite`** + **JSON reference data** | See §5 — deliberately the simplest thing that could work for a hackathon demo, with a clear upgrade path. |
| Live climate data | **Open-Meteo Archive API** | Free, key-less, no signup/API-key management to break during a demo. Pulls real historical hourly temperature/solar/wind/cloud data for the region, rather than inventing numbers. |

---

## 5. The Data / "Database" Layer — explained plainly

This is a common judge question, so answer it directly:

**Three kinds of data, three appropriate storage choices — not one database
trying to do everything:**

1. **Reference data (materials, regions, precomputed cases)** — plain JSON
   files (`server/mockData/*.json`). This is *catalog* data: a handful of
   materials with fixed properties, four region coordinates. It doesn't
   change at runtime, doesn't need transactions, and a database would be
   pure overhead. Read once, served from memory.
2. **Live external data (climate)** — fetched on demand from Open-Meteo,
   cached in-memory for 1 hour per region/season. Not stored permanently
   because it's not ours to own — we re-derive it from the source of truth
   each time, with a local fallback if the network call fails.
3. **User-generated data (run history)** — **SQLite**, via Node 22's
   built-in `node:sqlite` module. Every simulation run (inputs + full
   result) is persisted to `server/data/history.db` and surfaced in the
   "Compare & History" tab. This is genuinely a database — it's queryable,
   persists across server restarts, and needed no external DB server to set
   up, which matters when you're demoing on a laptop with no internet
   guarantee.

**Why not PostgreSQL/MongoDB (yet)?** Because at this stage there's exactly
one write pattern (log a completed run) and one read pattern (list recent
runs) — a full DBMS would add a service to install, a connection string to
manage, and a failure mode ("what if the DB is down") for zero functional
benefit over SQLite at this scale. The moment this needs multi-user
concurrent writes, remote access, or larger datasets (e.g. thousands of
precomputed ANSYS cases), swapping SQLite for Postgres is a contained
change — the `historyService.js` module is the only place that touches the
database at all; nothing else in the codebase depends on *which* database
it is.

---

## 6. API Design — the "frozen contract" pattern (this is the answer to "how do you connect to ANSYS")

There are two REST boundaries in the system, and they're deliberately
decoupled:

**Public API (React ↔ Node)** — documented in full in `server/schema.md`:

| Endpoint | Purpose |
|---|---|
| `GET /api/materials` | Material property library |
| `GET /api/regions` | Selectable regions with coordinates |
| `GET /api/climate?region=&season=` | Live climate profile |
| `GET /api/simulation-result?...` | Fetch a result for a given design (no artificial delay) |
| `POST /api/run-simulation` | Full run — persists to history |
| `GET /api/compare?...` | 84-configuration optimization sweep |
| `GET /api/history?limit=` | Recent persisted runs |

Every one of these returns a **frozen JSON shape** — a fixed schema for
`insideTemp`, `ambientTemp`, `solarEnergy`, `heatFlow`, `efficiencyScore`,
etc. — enforced centrally by `services/resultAdapter.js`, no matter what
actually produced the numbers behind it.

**Internal API (Node ↔ Python FastAPI)**: `GET /health`, `POST /simulate`.

**The key design decision**: `services/simulationService.js#getResult()` is
the *only* place that decides where a result comes from:

```js
export async function getResult(params) {
  if (SIMULATION_MODE === 'ansys-live') {
    try {
      return await requestAnsysSimulation(params);   // real PyMAPDL solve
    } catch {
      // falls through automatically — no crash, no user-visible error
    }
  }
  return precomputedOrFormulaicMock(params);           // safe fallback
}
```

This means **the frontend was built and finished without ever needing a
live ANSYS connection** — it only ever talks to the Node API, and the Node
API guarantees the same response shape either way. That's why the dashboard
demo is fully functional today even though ANSYS isn't wired up live (§7).

---

## 7. ANSYS Integration — honest current status

**Be upfront about this if asked — it's a defensible, well-engineered
situation, not a hidden gap:**

- The full pipeline was built: a PyMAPDL physics engine (`Ansys
  simulation/engine/`) implementing SOLID87 tetrahedral thermal FEA, Robin
  convection, multi-orientation Sol-Air solar loading, and an energy-balance
  self-check; a FastAPI microservice wrapping it; and a Node-side client
  (`ansysClient.js`) with a health check and automatic fallback.
- **It is not connected live in the current demo build** — ANSYS Mechanical
  APDL is commercial engineering software (even the free Student tier needs
  an account, EULA acceptance, and a ~25–35 GB interactive install), and
  getting a licensed install working on the demo machine hit setup problems
  we ran out of time to resolve before judging.
- **What this means in practice**: the dashboard currently runs on its
  fallback path — a precomputed dataset plus a seeded formulaic generator
  that produces plausible, internally-consistent results (same inputs
  always give the same outputs, and every documented input — materials,
  openings, orientation, live climate — measurably changes the output).
  This is clearly labeled: the "Data Source" badge in the top bar shows
  **"Mock"**, not "ANSYS Live," so nothing is being misrepresented to a
  judge who looks closely.
- **What would need to happen for it to go live**: install a licensed
  ANSYS Mechanical APDL, start the FastAPI service on port 8000, and set
  `SIMULATION_MODE=ansys-live` (already the default). **Zero frontend
  code changes required** — that's the entire point of the frozen-contract
  architecture in §6.
- We *did* verify the Node↔FastAPI pipeline itself end-to-end with an
  automated integration test (`server/tests/ansysIntegration.test.js`),
  including a run against a real licensed ANSYS install on a teammate's
  machine during development (see `docs/integration/` for that run's
  output) — so the plumbing is proven, just not live on the presentation
  machine today.

---

## 8. Scalability

**Technical scalability (can this handle real load?):**
- The Node API is stateless per request — no session state held in memory
  between calls — so it can be horizontally scaled behind a load balancer
  with no architectural change.
- The one stateful piece (SQLite run history) is isolated in
  `historyService.js`; swapping it for a networked database (Postgres,
  MongoDB) to support multiple concurrent server instances is a contained,
  single-file change.
- The 84-configuration optimization sweep runs in-process and returns in
  well under a second in mock mode; if backed by live ANSYS, this would
  become a batch/queue job (see Future Scope) rather than a synchronous
  request — the architecture already anticipates this since `getResult()`
  is `async` and swappable.
- The frontend is a static Vite build — deployable to any CDN (Vercel,
  Netlify, S3+CloudFront) with no server-side rendering to scale.

**Scope scalability (can this cover more than Ladakh?):**
- Regions are data, not code — `server/mockData/regions.json` currently
  has Ladakh, Siachen, Spiti, and Kaza; adding a new high-altitude region
  is adding one JSON entry with coordinates, because climate is fetched
  live from Open-Meteo by lat/long, not hand-authored per region.
- Materials are the same pattern — `materials.json` currently has 4
  entries; a new material (with real thermal-conductivity/density/heat-
  capacity data) is one more entry, immediately available in the layer
  builder and the optimization sweep with no code change.
- Shapes required an actual code change (new geometry), but the geometry
  builder (`shelterGeometry.js`) is written as one function per shape
  returning a standard `{ geometry, decorations }` contract — a fourth
  shape is additive, not a rewrite.

---

## 9. Future Scope

**Near-term (natural next steps):**
1. Get the licensed ANSYS install working and flip `SIMULATION_MODE` to
   live — no frontend changes needed, as established above.
2. Switch the ANSYS engine from steady-state + synthetic diurnal curve to
   genuine **transient** (time-integrated) FEA for the 24h temperature
   curve.
3. Wire the ANSYS engine's real per-height nodal field into the frontend's
   vertical-stratification heatmap for every result, not just as a
   synthetic fallback.
4. Batch/precompute a large case library from real ANSYS runs so the
   84-configuration comparison sweep can be backed by real physics instead
   of the same rule-based model used for a single result.

**Medium-term:**
5. Persist to a networked database (PostgreSQL) once multi-user / multi-
   device access is needed.
6. Report export (PDF/shareable summary) of a chosen design's predicted
   performance — useful for defence/government stakeholders evaluating a
   real build.
7. Cost and logistics overlay per material (transport feasibility to
   remote high-altitude sites), turning a thermal recommendation into a
   buildable one.
8. Sensitivity analysis view — which single variable (material thickness,
   orientation, opening count) moves the efficiency score the most.

**Long-term:**
9. IoT integration — once a shelter is actually built, live temperature
   sensors could feed back into the same dashboard to validate predictions
   against reality and refine the model over time.
10. Mobile app (Flutter, as named in the original pitch deck) for field
    use by engineers/NGOs at a construction site.
11. Expand beyond India's high-altitude regions to any extreme-climate
    context (Arctic research stations, high-desert, etc.) — the
    architecture doesn't assume "Ladakh" anywhere except the default UI
    selection.

---

## 10. Anticipated Judge Q&A

**Q: Why simulate instead of just building and testing shelters physically?**
A: Physical trial-and-error is exactly what's happening today — e.g.
SECMOL's rammed-earth passive-solar school in Leh, which genuinely holds
+14°C inside at -25°C outside with zero external heating, was built by
trial and error over years, not simulation. That proves the *concept*
works, but doesn't give anyone a way to predict performance *before*
building the next one, in a different region, with different materials.
Simulation turns months of trial-and-error into minutes of iteration.

**Q: What's actually novel here — isn't this just a form with charts?**
A: Three things together, not any one alone: (1) a physics-grounded
simulation engine (real FEA via ANSYS, not a lookup table) behind (2) a
genuinely interactive comparison engine that sweeps and ranks 84 real
design combinations rather than showing one static "recommended" answer,
visualized through (3) a 3D thermal heatmap that makes an abstract
temperature number immediately legible to a non-engineer — a builder,
an NGO, or a defence procurement officer, not just a thermal analyst.

**Q: How do you know your mock/formulaic numbers are believable, given
ANSYS isn't live?**
A: Two ways. First, the formulaic model isn't arbitrary — it's built from
each material's actual thermal-conductivity/density/heat-capacity values
computing a real thermal-resistance and thermal-mass score, so a better
insulator numerically produces a better result, the same direction real
physics would. Second, we ground-truthed the *plausibility* against
published field data — the SECMOL result above, and materials' published
values — rather than inventing numbers from nothing (see
`server/schema.md` and the deck's Research & References slide).

**Q: If ANSYS isn't connected, what exactly did you build?**
A: The full pipeline exists and was tested — a PyMAPDL FEA physics engine,
a FastAPI microservice, and a Node client with health-checking and
automatic fallback — verified with an automated integration test suite,
including one real run against a licensed ANSYS install during
development. What's missing is a licensed ANSYS install running on *this*
presentation machine, which is a software-licensing/logistics gap, not an
unbuilt feature. Flipping it on requires zero changes to the dashboard.

**Q: Why two backend languages (Node and Python) instead of one?**
A: PyMAPDL, the official client for ANSYS Mechanical APDL, only exists in
Python — there's no alternative there. Node/Express handles the API
orchestration layer (talking to the frontend, the weather API, and SQLite)
because it's the same language as the React frontend, which sped up
development. The two only ever talk over one clean HTTP boundary.

**Q: Why SQLite instead of a "real" database?**
A: See §5 above — it's the simplest tool that's actually correct for the
current write/read pattern (log a run, list recent runs), needs no external
service to install or that could go down mid-demo, and is a contained,
single-module swap to Postgres/MongoDB once there's an actual reason to
(multi-server concurrency, much larger datasets).

**Q: Is this ready for real government/defence deployment?**
A: Not yet as-is — it's a working prototype proving the concept and
workflow end-to-end. The honest gap list to production: live (not mock)
ANSYS results at scale, a networked database, authentication/access
control (currently none — anyone who runs the app can use it), and
validation against more real built shelters beyond the one SECMOL
reference case. All of those are scoped in the Future Scope section, not
open questions about *whether* they're possible.

**Q: How do you handle a user with no internet connection during a demo
(the live weather call)?**
A: `weatherService.js` has an explicit offline fallback — if the Open-Meteo
call fails or times out, it derives a climate estimate from a static
reference table adjusted for the target region's elevation via a standard
environmental lapse rate (~6.5°C/1000m), so the app degrades gracefully
rather than breaking.

**Q: Why these specific 4 materials and 3 shapes?**
A: The materials (Rammed Earth, PU Foam, PCM, Insulated Composite) were
chosen to span the two fundamentally different passive strategies referenced
in the deck's research: high thermal-mass materials (rammed earth) that
absorb and slowly release heat, and high-insulation materials (PU foam,
insulated composite) that resist heat loss outright, plus phase-change
material (PCM) which does both by design. The three shapes — a gabled
Rectangular house, a Dome (matching the real SECMOL/Ladakh reference
shelters), and a Vault (a lean-to/Trombe-wall archetype with a glazed
south face, tied to the Trombe-wall passive-solar study in our own ANSYS
reports) — were picked to represent architecturally distinct, real passive-
solar strategies, not arbitrary geometric shapes.

**Q: How is "efficiency score" and "most efficient combo" actually
computed — is it hardcoded?**
A: No — `optimizationService.js#compareConfigurations()` genuinely sweeps
every shape × orientation × material combination (84 total), scores each
with the same rule-based thermal model used for a single result, and picks
the highest-scoring one. This replaced an earlier hardcoded placeholder
string entirely; it's verifiable live by triggering a comparison and
watching the "configurations evaluated: 84" count.

**Q: What happens to the "Openings" input — does it actually affect
anything, or is it decorative?**
A: It's a real physical input. Door count, window count, and ventilation
level (Low/Medium/High air-changes-per-hour) feed
`computeOpeningsLossFactor()`, which scales the openings' share of heat
loss and the overall efficiency score — verified live: raising windows and
ventilation from default to maximum measurably increased heat loss through
openings and dropped the efficiency score in testing. It's also visually
represented — doors and windows are rendered as real geometry on the 3D
model, not just numbers in the output panel.

**Q: What's the business model / who would actually use and pay for this?**
A: Primary users are the ones named directly in the deck: defence/border
infrastructure planners (Army/ITBP/BRO, who are already adopting passive
solar housing in Ladakh per public reporting), NGOs and builders doing
region-specific construction for local communities, and researchers
studying thermal performance across material/geometry combinations.
Monetization isn't the hackathon's focus, but the natural model is
licensing/deployment to government infrastructure bodies (DRDO/BRO-aligned)
rather than a consumer product.

**Q: How long did this take to build, and how was the work split?**
A: The dashboard (React frontend + Node API + mock data layer) and the
ANSYS physics engine (Python/PyMAPDL + FastAPI) were built as two parallel
tracks specifically so neither blocked the other — the frontend team could
finish and demo the full workflow without waiting on a working ANSYS
install, which is exactly why the fallback architecture in §6 exists in
the first place, not as an afterthought.

**Q: Why is the climate data labeled with a specific year (e.g. "2026")
instead of always "live right now"?**
A: The climate values come from Open-Meteo's *archive* API — real recorded
hourly data, not live current-moment weather — because we need a full 24h
diurnal profile for a representative week of the selected season (winter
or summer), and "right now" can only ever be one season. It automatically
uses the most recent occurrence of that season's window that has already
fully happened (this year if it's already passed, otherwise last year), so
the data is as current as it can genuinely be while still representing the
requested season.

---

## 11. Quick-Reference Numbers (keep these ready)

- **84** configurations swept per optimization run (3 shapes × 4
  orientations × 7 material combos)
- **4** materials in the library, composable into multi-layer walls
- **3** shelter shapes: Rectangular (gabled), Dome (with entrance
  vestibule), Vault (Trombe-wall lean-to)
- **4** regions: Ladakh, Siachen Glacier, Spiti Valley, Kaza
- **24-hour** hourly resolution on every time-series output
- **~250ms** fallback time when ANSYS is unreachable (not a hung timeout)
- **7** public REST endpoints, all conforming to one frozen response schema
- **1900–2100 kWh/m²/year** — Ladakh's solar irradiance (the core resource
  this project is designed to capture and retain)
- Real field validation reference: **SECMOL's rammed-earth school in
  Leh — +14°C inside at -25°C outside, zero external heating**

---

## 12. If Asked to Demo Live — suggested script

1. Open the **Design Studio** tab — show Location Data pulling real live
   climate data for Ladakh (point out the "(Open-Meteo, 2026)" label and
   the editable Ambient Conditions fields).
2. Change Shape from Dome to Rectangular to Vault — show the 3D model
   changing to genuinely different, recognizable architecture each time
   (not just a color change).
3. Add a PCM layer on top of Rammed Earth in Material Properties — point
   out the animated layer stack and the 3D model's color/tint updating.
4. Bump Windows and Ventilation to maximum — show the Heat Flow Analysis
   card's "Openings" watts and percentage rising in real time.
5. Click **Run Simulation** — point out the "Data Source: Mock" badge and
   proactively explain the ANSYS situation from §7 before a judge asks.
6. Switch to **Compare & History** tab — show the 84-configuration ranked
   chart and the recommended design, then the persisted run history.
