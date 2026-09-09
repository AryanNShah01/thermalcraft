# `Aryan` Branch Audit — Plan Conformance + ANSYS Connectivity + Gap Closure

Scope: after merging `origin/Arav` into `Aryan` (commit `059baa9`). Verified by
reading the actual source (not just docs), running the Node server and Vite
client locally, hitting every API endpoint with curl, and driving the live UI
in a browser (clicking openings steppers, watching Comparison/History cards
update).

**Bottom line: yes — this branch follows the plan thoroughly, and the ANSYS
backend connection is real, correctly contracted, and safely degrades to mock
when ANSYS isn't available.** Two of the three 🔴 gaps from
`CANVA_GAP_ANALYSIS.md` are now closed; the third is substantially addressed
via a different (arguably better) mechanism. One cosmetic gap (branding)
remains untouched.

---

## 1. Does it follow our plan? Yes — architecture matches exactly

`PROJECT_PLAN.md` §5 defined the integration contract: dashboard sends
{climate, geometry, materials} → gets back {insideTemp, ambientTemp,
solarEnergy, heatFlow, efficiencyScore, mostEfficientCombo, energySavedPercent,
source}. The branch implements this as a real 3-tier system:

```
React (5173) → Node/Express (4000) → FastAPI (8000) → ANSYS MAPDL (PyMAPDL)
```

- `server/config.js` — `SIMULATION_MODE` (`ansys-live` default | `mock`),
  `ANSYS_SERVICE_URL`, timeout. Clean, matches the "swap point" design.
- `server/services/ansysClient.js` — POSTs to `/simulate`, has a real
  `/health` probe, converts openings (doors/windows/ventilation) into
  `air_changes_per_hour` for the physics side.
- `server/services/resultAdapter.js` — the enforcement point: **every**
  result, whichever source produced it, gets coerced into the exact frozen
  shape (`insideTemp.hours`/`.values`, etc.) before it ever reaches the
  route handler. This is exactly the "one swappable function" design from
  `PROJECT_PLAN.md` §5, done correctly.
- `server/services/simulationService.js#getResult()` — tries ANSYS first
  (if `ansys-live`), catches failure, falls back to precomputed →
  formulaic mock. **I verified this fallback is fast, not a hung 60s
  timeout**: with no FastAPI service running, `GET /api/simulation-result`
  returned in 251ms via the catch path.
- `Ansys simulation/api/schemas.py` — the actual FastAPI-side
  `SimulationRequest`/`SimulationResponse` Pydantic models mirror the Node
  contract field-for-field (not the deeper `ShelterGeometry`/nested
  physics dataclasses used one layer further in — see note in §4).

**I ran the Node integration test suite** (`npm test` in `server/`, no ANSYS
installed here) — all pass, including live schema validation:

```
RESULT: ALL INTEGRATION TESTS PASSED (100% OK)
source: mock, all 24h series present, heatFlow/efficiencyScore/
mostEfficientCombo all valid
```

And per `docs/integration/PHASE_7_MAIN_PROJECT_INTEGRATION_PROGRESS.md`, on
the machine where ANSYS MAPDL 26.1 is actually licensed and installed
(Arav's), the same test suite was run against a **live FEA solve** and
passed too (`source: "ansys-live"`, real Roof/Wall/Openings Watts, 77%
efficiency, ~31s runtime). So this isn't just theoretically wired — it's
been exercised against real ANSYS at least once.

---

## 2. Gap-by-gap: what's closed vs. still open (from `CANVA_GAP_ANALYSIS.md`)

### 🔴 Gap #1 — Openings input — **CLOSED, verified working**
`ShelterDesignSection.jsx` now has a Doors/Windows stepper pair and a
Ventilation Low/Medium/High select, wired through `SimulationContext` →
`fetchSimulationResult`/`runSimulation` → `computeOpeningsLossFactor()` in
`simulationService.js`.

I drove this live in the browser: bumping Windows 2→5 and Ventilation
Medium→High moved `openingsW` **11W → 19W**, total heat flow **51W → 59W**,
and efficiency score **52% → 42%** — a real, reactive input, not decoration.

### 🔴 Gap #2 — Climate values are locked read-outs — **now CLOSED**
`server/services/weatherService.js` pulls **real historical climate data
from Open-Meteo's archive API** per region/season (elevation-lapse-rate
offline fallback), so the baseline numbers are genuinely live, not a static
table. Region selection also expanded from Ladakh-only to
Ladakh/Siachen/Spiti/Kaza with correct lat/long/elevation.

On top of that, `AmbientConditions.jsx` now uses a new `EditableReadoutField`
(`client/src/components/common/Field.jsx`) — Avg Temp, Solar Irradiance,
Wind Speed, and Cloud Cover are all live number inputs, pre-filled with the
fetched value, with a "↺ live" reset once overridden. The override
(`climateOverride`) flows through `SimulationContext` → `GET
/api/simulation-result` / `POST /api/run-simulation` → `server/routes/api.js`
→ `simulationService.js#applyClimateOverride()`, which shifts/scales the 24h
ambient-temp and solar-flux curves rather than replacing them with a flat
line, and marks the result `source: "user-override"` (shown in the top bar
as "Custom Reading"). It's also mapped onto the ANSYS FastAPI request's
existing `ambient_temp_c` / `solar_irradiance_peak_w_m2` / `wind_speed_m_s`
override fields in `ansysClient.js`, so a live ANSYS run honors it too.

**Bug found and fixed while wiring this up**: the mock generator's
`insideTemp` and `totalSolarKwh` were *not actually functions of the
climate data at all* — they were derived purely from material/shape/
orientation, using `climate.ambientTemp`/`climate.solarFlux` only for
hour-of-day shape, not magnitude. That meant the original override (and,
more importantly, region/season/live-weather differences in general) moved
the *outside* line on the chart but not the *inside* prediction or solar
total — silently defeating the whole point for the mock path. Fixed by
keying both off the climate values relative to the Ladakh-winter baseline
the formulas were tuned against (`REFERENCE_AMBIENT_C`,
`REFERENCE_SOLAR_IRRADIANCE`), scaled by how exposed the shelter is
(insulation/openings for temperature sensitivity). Verified: overriding to
-30°C / 800 kWh/m²/y dropped predicted inside temp 4.8°C→-7.2°C and solar
energy 31.7→17.3 kWh; a mild/sunny override raised them to 14.5°C / 54.2 kWh.

### 🔴 Gap #3 — No compare/recommend-the-best flow — **CLOSED, and it's real**
`server/services/optimizationService.js#compareConfigurations()` sweeps
3 shapes × 4 orientations × 7 material combos = **84 configurations**,
scores each with the same rule-based model used for single results, and
returns a ranked top-10 + best pick. `mostEfficientCombo` on every result
is now this computed answer, not the old hardcoded `"PCM + Multi-material"`
string. Exposed as `GET /api/compare`, rendered in `ComparisonCard.jsx`
("5. Optimization & Comparison") with the current selection and the winner
color-highlighted in a horizontal bar chart. I confirmed via curl
(`configurationsEvaluated: 84`) and in the live UI.

Bonus, not in the original gap list but closes another deck box: **Run
History / persistence** — `server/services/historyService.js` uses Node's
built-in `node:sqlite` to log every `POST /api/run-simulation` to
`server/data/history.db`, exposed via `GET /api/history` and shown in
`RunHistoryCard.jsx`. This is the "Database" box from the architecture
diagram, previously completely absent. Verified: ran a simulation, it
appeared in history immediately.

### 🟡 Gap #4 — Branding — **now CLOSED**
App renamed to **ThermalCraft** (`TopBar.jsx` header + logo badge "TC",
`client/index.html` `<title>`), with "High Altitude Shelter Model" kept as
the subtitle so the descriptive name isn't lost. Top-bar "Data Source" badge
also got a proper label map (`ansys-live` → "ANSYS Live", `open-meteo` →
"Live Weather", `user-override` → "Custom Reading", etc.) instead of
printing raw internal source strings.

### 🟡 Gap #5/#6 — recommendation phrasing / % heat-flow breakdown — **both now CLOSED**
`mostEfficientCombo` format (`"Dome + South + Insulated Composite + PCM"`)
already matched the deck. Fixed the capitalization bug: `labelForCombo()` in
`optimizationService.js` now looks up each material's actual `name` field
(e.g. `"PCM"`, `"PU Foam"`) instead of title-casing the id, so it no longer
renders `"Pcm"`. `HeatFlowCard.jsx` now shows a `%` under each Watts figure
and in the tooltip, alongside the absolute values (kept the Watts as
primary since they're more informative, added `%` rather than replacing).

---

## 3. New things this branch adds beyond the original gap list

- **3D heatmap now driven by a real vertical temperature profile**, not
  just one scalar average. `result_extractor.py` bins actual ANSYS nodal
  temperatures into 10 height bands (floor→roof); `simulationService.js`'s
  mock path synthesizes a physically-plausible equivalent (well-insulated
  combos → flatter gradient, poorly insulated → more stratified). The
  shader (`heatmapShader.js`) blends between old height-based visual and
  this real profile via `uUseProfile`. I confirmed this renders correctly
  and shifts color balance when materials change.
- **Multi-region support** (Ladakh/Siachen/Spiti/Kaza) — closes a gap Arav
  identified independently in `docs/PITCH_DECK_GAP_ANALYSIS.md` that wasn't
  in my original list but is explicitly named in the deck.

---

## 4. Minor issues found — all fixed in this pass

1. **Doc/code mismatch** (`API_CONTRACT_SPECIFICATION.md` §2.2 showed the
   deep internal physics dataclass as if it were the FastAPI wire contract)
   — **fixed**: added a note distinguishing the actual flat HTTP contract
   (`api/schemas.py`) from the internal `physics_engine.py` shape shown
   below it.
2. **`node:sqlite` is experimental** — still logs an `ExperimentalWarning`
   on every server start. Harmless today (Node 22.19), left as-is; just
   worth knowing it's not a stable Node API long-term.
3. **`mostEfficientCombo` capitalization** (`"Pcm"` instead of `"PCM"`) —
   **fixed**, see gap #5/#6 above.
4. Two reference docs describing ANSYS availability differently, written on
   different machines (`docs/PITCH_DECK_GAP_ANALYSIS.md` vs.
   `docs/integration/PHASE_7_MAIN_PROJECT_INTEGRATION_PROGRESS.md`) — left
   as-is (both are accurate for where they were written; merging them is a
   documentation nice-to-have, not a code issue).

---

## 5. What was fixed in this pass

1. **Branding** — renamed to **ThermalCraft** (top bar + browser tab title),
   kept "High Altitude Shelter Model" as subtitle.
2. **Climate values made genuinely editable** — `EditableReadoutField` +
   `climateOverride` plumbed through the whole stack (client state → API →
   mock generator → ANSYS request), closing gap #2 for real.
3. **Found and fixed a real correctness bug** while wiring #2: the mock
   generator's inside-temperature and total-solar-energy numbers were
   completely decoupled from the actual climate data (region/season/live
   weather differences never moved them, only the outside-temp line). Now
   both scale off the site's real ambient temp and solar irradiance.
4. **Cosmetic fixes**: material name capitalization in generated
   recommendation labels; %-of-total readout added next to Watts in
   `HeatFlowCard`; `API_CONTRACT_SPECIFICATION.md` clarified.

Everything that was a real functional gap against both the PS and the pitch
deck — openings, editable/live climate data, and a genuine optimization/
comparison engine with persistence — is now built, wired end-to-end, and
verified working in this branch.
