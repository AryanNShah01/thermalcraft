# Canva Deck vs. Prototype — Gap Analysis

Reviewed: `ChaiLogic 2.0 - SIH2026.pdf` (6 pages: Title, Solution, Technical
Approach, Feasibility & Viability, Impact & Benefits, Research & References).

Short answer: **the Canva deck is a good, accurate pitch for this project overall**,
and most of it already matches what's running. But it makes a few specific
promises the prototype doesn't keep yet — most importantly **"openings"
(doors/windows/ventilation) as a user input**, which is called out in both
the deck *and* the original problem statement, and isn't in the app at all
right now, and **climate values (avg temp, solar irradiance, wind speed,
cloud cover) are locked read-only readouts, not actual inputs**, despite the
deck listing them under "Climate & Site Inputs" and the PS asking for
"user-defined inputs (real-time data...)". There's also a branding mismatch
(deck calls the product "ThermalCraft"; the app is titled "High Altitude
Shelter Model") and a "compare everything and recommend the best" flow that
the deck implies but the UI doesn't actually do yet.

Below is the full list, in priority order.

---

## 🔴 Must-fix — functional gaps (deck AND original PS both call for these)

### 1. Openings (doors/windows/ventilation) input — currently missing entirely
- **Where it's promised**: Technical Approach slide, box 2 "Shelter Design
  Inputs" explicitly lists *"Openings (Doors / Windows / Ventilation)"* as a
  peer input alongside geometry and dimensions. The original PS text also
  singles out *"effect of openings on outcome"* as one of the specific
  factors to study.
- **Current state**: `heatFlow.openingsW` exists as an **output** field
  (`server/mockData/simulationResults.json`, `client/src/components/output/HeatFlowCard.jsx`)
  but nothing on the input side drives it — there's no door/window/vent
  control anywhere in [ShelterDesignSection.jsx](client/src/components/input/ShelterDesignSection.jsx).
  It's a hardcoded number, not something the user can vary.
- **Fix**: Add an "Openings" sub-section to Shelter Design (door count,
  window count/size, or a simple "ventilation level" preset — small/medium/
  large, consistent with the existing size-preset pattern). Wire it into
  `comboKey`/the request params so `openingsW` actually responds to it
  (even in the mock formula in `simulationService.js`, it's a couple of
  lines to make `openingsW` scale with an `openings` param instead of being
  fixed per precomputed case).

### 2. Climate values are read-only, not actual inputs
- **Where it's promised**: Technical Approach slide, box 1 "Climate & Site
  Inputs" lists Ambient Temperature, Solar Radiation, Wind Speed, and Cloud
  Cover as **inputs**, alongside Region and Season/Date. The original PS
  asks the model to "take user-defined inputs (real-time climate data...)".
- **Current state**: In [AmbientConditions.jsx](client/src/components/input/AmbientConditions.jsx:24),
  Avg Temp, Solar Irradiance, Wind Speed, and Cloud Cover are all rendered
  with `ReadoutField` — a styled, non-interactive `<div>`. They're
  auto-derived from the region+season selection and can't be typed in or
  overridden. The **only** true climate input in the app is the
  region/season/date-range dropdowns in `LocationSection.jsx`.
- **Fix**: Either (a) make these four fields editable — swap `ReadoutField`
  for a numeric `<input>` that defaults to the region/season value but can
  be overridden (simplest, and matches "user-defined... real-time data"
  literally), or (b) keep them as auto-derived readouts but add a clearly
  separate "Override with live/custom reading" toggle so the demo can show
  a user actually typing in a real-time reading. Option (a) is less work —
  just needs the edited values to flow into the `climate` object used by
  the mini forecast charts and, ideally, into the simulation request.

### 3. No "compare everything and recommend the best" flow
- **Where it's promised**: Technical Approach slide, box 9 "Optimization /
  Comparison" — vary geometry × orientation × material layers, run an
  "AI / Rule-based Analysis" that scores each design and recommends the
  best configuration. Solution slide also lists "Comparative Analysis" as a
  named capability, separate from just picking one combo manually.
- **Current state**: The dashboard is single-design-at-a-time — you set
  inputs, run, see one result. There's no view that runs multiple
  combinations and shows a ranked comparison or an explicit "recommended
  design" callout.
- **Fix**: Add a lightweight comparison view — e.g. a "Compare" panel that
  lets the user select 2–4 material/shape/orientation combos, fires
  `GET /api/simulation-result` for each (already supported, no backend
  change needed), and renders them side-by-side with the winner highlighted.
  This can stay entirely on mock data for now — it's a frontend-only
  addition against the existing API.

---

## 🟡 Should-fix — consistency / branding

### 4. Product name mismatch
- Deck: **"ThermalCraft"** (Solution slide title: "OUR SOLUTION: ThermalCraft").
- App: **"High Altitude Shelter Model"** ([TopBar.jsx:14](client/src/components/TopBar.jsx:14)).
- A judge who saw the deck and then opens the live demo will notice the
  name doesn't match. Fix: either rename the app to ThermalCraft, or make
  the deck's title consistent with the app — pick one, but they should
  match. (Cheapest fix: change the `<h1>` text and `<title>` in
  `client/index.html` to "ThermalCraft — High Altitude Shelter Model".)

### 5. "Best design recommendation" wording doesn't match the deck's format
- Deck (Results slide, box 7): *"Best Design Recommendation — Dome + South +
  Rammed Earth + PCM (89% Efficiency)"* — i.e. shape + orientation +
  material spelled out together with the score.
- App: `EfficiencyCard` shows `mostEfficientCombo` ("PCM + Multi-material")
  and `efficiencyScore` (88%) separately — close, but not the same
  shape+orientation+material phrasing.
- Fix: either change the mock `mostEfficientCombo` strings in
  `simulationResults.json` to the fuller "Dome + South + Rammed Earth + PCM"
  format, or compose that string client-side from the current shape/
  orientation/materials state so it's always accurate to what's selected.

### 6. Heat Flow shown as absolute Watts vs. deck's percentage breakdown
- Deck (Results slide): *"Heat Loss Breakdown — Roof 40% / Walls 30% /
  Openings 30%"* (pie-style).
- App: `HeatFlowCard` shows roofW/wallW/openingsW as a horizontal bar chart
  in Watts.
- Not wrong — Watts is arguably more informative — but if the deck's exact
  visual is what the team wants judges to recognize, either add a %-of-total
  readout next to the Watts, or swap to a donut chart. Low priority; the
  underlying data already supports computing percentages (`roofW/totalW` etc).

---

## 🟢 Nice-to-have — deck implies these but they're genuinely optional

### 7. Explicit numeric dimension inputs
- Deck lists "Dimensions (Length × Width × Height)" as a distinct input.
- App only has fixed presets (Small/Medium/Large) with dimensions shown as
  a label under each button — this was a deliberate design choice (see
  [PROJECT_BRIEF.md](PROJECT_BRIEF.md): "fixed presets... since inputs must
  map to a fixed set of precomputed cases later"), and is fine to keep as-is
  for the demo. Not a real gap, just flagging that the deck's phrasing
  ("Length x Width x Height") implies free numeric entry, which we
  intentionally don't do. No action needed unless the team wants to change
  this design decision.

### 8. "Historical Simulations" / "Weather APIs" as data sources
- Deck (Technical Approach, box 8) lists Weather APIs and a historical
  simulation library as external data sources.
- Already tracked as a known future step in [PROJECT_PLAN.md](PROJECT_PLAN.md)
  Phase 4 ("Real climate data"). No new gap — just confirms the roadmap is
  aligned with the deck.

---

## ✅ Already matches — no action needed

- **3D visualization with heatmap overlay** — deck's "Interactive 3D
  Visualization" claim and the igloo/dome heatmap graphic match
  `ShelterViewport.jsx` almost exactly (height + temperature-based color
  ramp, orbit controls).
- **User-defined inputs: shape/size/orientation, materials incl. composite
  layers** — all present and genuinely editable (`ShelterDesignSection`,
  `MaterialSystem`). Region/climate is present as a *selector* (see #2 above
  for why the underlying climate numbers themselves aren't editable).
- **Predictive outputs: inside temp over time, solar thermal energy, heat
  flow** — all three PS-required predictions are implemented exactly as
  described (`InsideTempCard`, `SolarEnergyCard`, `HeatFlowCard`).
- **Efficiency score + energy saved %** — matches deck's "Efficiency Score
  Energy Scored" box (`EfficiencyCard`).
- **Backend as an orchestration layer with a swappable simulation source**
  — matches deck's Backend/API box concept (input validation → simulation
  orchestration → results processing), already built as `simulationService.js`
  with the `getResult()` swap point.
- **"Data Source: Mock" badge concept** — deck doesn't show this directly,
  but it's consistent with the mock→DB→ANSYS swap story told across the
  deck's Backend and Future Enhancements boxes.

## ⚪ Deck-only, no prototype action (belongs to the ANSYS / backend-infra track)

- ANSYS Transient Thermal box (conduction/convection/solar radiation/
  boundary conditions) — this is the physics engine, tracked separately in
  [PROJECT_PLAN.md](PROJECT_PLAN.md) Phase 2, not dashboard work.
- PostgreSQL/MongoDB + FastAPI mentions in the Backend box — the deck's
  icon row is a bit aspirational/mixed (we're Node+Express only, not
  FastAPI); this is fine as "future" per the deck's own Future Enhancements
  slide, doesn't need prototype changes now.
- DRDO/BRO compliance, market sizing, payback period, references — pure
  pitch content, no code implications.

---

## Suggested order of work

1. Add Openings input (door/window/ventilation) — closes a real PS
   requirement gap.
2. Make climate values (temp, solar, wind, cloud cover) editable — closes
   the other real PS/deck requirement gap ("user-defined... real-time data").
3. Add a simple multi-combo Comparison view — closes the "Optimization /
   Comparison" gap, and is genuinely useful for the live demo ("watch it
   find the best design" is a strong demo beat).
4. Rename to match "ThermalCraft" branding (or update the deck instead —
   team's call, just needs to be consistent).
5. Polish: recommendation string format, heat-flow percentage display.
