/**
 * Result Analysis
 * ===============
 * Turns a simulation result + the inputs behind it into a physics-grounded
 * explanation: how the efficiency score was computed, which building-physics
 * factors pushed it up or down, and what to change next. Deterministic — the
 * AI summary (summaryService.js) is layered on top of this, never instead of it.
 */
import materials from '../mockData/materials.json' with { type: 'json' };
import { computeCombinedFactor, computeOpeningsLossFactor, normalizeOpenings } from './simulationService.js';

const materialsById = Object.fromEntries(materials.map((m) => [m.id, m]));

// Must mirror the box dimensions the ANSYS service meshes for each size
// (Ansys simulation/api/service.py -> map_request_to_physics_input).
const SIZE_DIMS_M = {
  small: { L: 3.0, W: 2.5, H: 2.5 },
  medium: { L: 4.0, W: 3.0, H: 2.8 },
  large: { L: 5.0, W: 4.0, H: 3.0 },
};

// Must mirror ansysClient.js's ACH mapping.
const VENTILATION_ACH = { low: 0.8, medium: 1.5, high: 2.6 };

// Standard inside/outside surface film resistances for walls (ISO 6946).
const R_SI = 0.13;
const R_SE = 0.04;

const SHAPE_LABELS = { rectangular: 'House', dome: 'Dome', vault: 'Vault' };
const ORIENTATION_NOTES = {
  south:
    'At ~34°N the winter sun stays low in the southern sky, so a south-facing main façade collects the most direct irradiance — the core idea of passive solar heating.',
  east: 'An east-facing façade only catches the weaker morning sun, so daily solar gain is noticeably lower than facing south.',
  west: 'A west-facing façade only catches afternoon sun, arriving late in the day when outdoor air is already cooling.',
  north:
    'In the northern hemisphere a north-facing façade receives almost no direct winter sun — mostly diffuse sky light — so solar heat gain is minimal.',
};

const avg = (arr) => (Array.isArray(arr) && arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
const round = (n, d = 2) => Number(Number(n).toFixed(d));

function resolveLayers(materialCombo, customMaterial) {
  const ids = (materialCombo || 'rammed-earth').split('+').map((s) => s.trim()).filter(Boolean);
  return ids
    .map((id) => {
      if (id === 'custom' && customMaterial) {
        return {
          id: 'custom',
          name: customMaterial.name?.trim() || 'Custom material',
          thicknessCm: Number(customMaterial.thicknessCm) || 25,
          thermalConductivity: Number(customMaterial.thermalConductivity) || 0.3,
          density: Number(customMaterial.density) || 800,
          heatCapacity: Number(customMaterial.heatCapacity) || 1.0,
        };
      }
      return materialsById[id] ? { ...materialsById[id] } : null;
    })
    .filter(Boolean);
}

function rate(value, goodIf, fairIf) {
  if (goodIf(value)) return 'good';
  if (fairIf(value)) return 'fair';
  return 'poor';
}

/**
 * @param {object} inputs  { materialCombo, customMaterial, orientation, size, shape, region, season, openings }
 * @param {object} result  the frozen simulation-result object (see server/schema.md)
 */
export function analyzeResult(inputs = {}, result = {}) {
  const size = (inputs.size || 'medium').toLowerCase();
  const orientation = (inputs.orientation || 'south').toLowerCase();
  const shape = (inputs.shape || 'dome').toLowerCase();
  const openings = normalizeOpenings(inputs.openings);
  const layers = resolveLayers(inputs.materialCombo, inputs.customMaterial);

  // --- Envelope: thermal resistance (series layers) and U-value ---
  const layerResistances = layers.map((m) => ({
    name: m.name,
    thicknessCm: m.thicknessCm,
    conductivity: m.thermalConductivity,
    resistance: round(m.thicknessCm / 100 / m.thermalConductivity, 3),
  }));
  const rWall = R_SI + R_SE + layerResistances.reduce((a, l) => a + l.resistance, 0);
  const uWall = 1 / rWall;

  // --- Thermal mass per m² of wall (ρ·c·t) ---
  const thermalMassKJ = layers.reduce((a, m) => a + m.density * m.heatCapacity * (m.thicknessCm / 100), 0);

  // --- Geometry & temperatures ---
  const dims = SIZE_DIMS_M[size] || SIZE_DIMS_M.medium;
  const wallArea = 2 * (dims.L + dims.W) * dims.H;
  const volume = dims.L * dims.W * dims.H;
  const insideAvg = avg(result.insideTemp?.values);
  const outsideAvg = avg(result.ambientTemp?.values);
  const deltaT = insideAvg - outsideAvg;

  // --- Air leakage: same ACH the solver receives ---
  const baseAch = VENTILATION_ACH[openings.ventilation] ?? VENTILATION_ACH.medium;
  const ach = baseAch * (1 + openings.doors * 0.05 + openings.windows * 0.03);
  // Sensible infiltration loss: Q = ρ·cp·(ACH·V/3600)·ΔT ≈ 0.33·ACH·V·ΔT  [W]
  const infiltrationW = 0.33 * ach * volume * Math.max(0, deltaT);
  const wallConductionW = uWall * wallArea * Math.max(0, deltaT);

  // --- Heat loss breakdown (from the result itself) ---
  const hf = result.heatFlow || {};
  const totalLossW = (hf.roofW || 0) + (hf.wallW || 0) + (hf.openingsW || 0);
  const share = (w) => (totalLossW > 0 ? Math.round((w / totalLossW) * 100) : 0);

  // --- How the score itself was computed ---
  const source = result.source || 'mock';
  let scoreModel;
  if (source === 'ansys-live' && result.rawPhysics?.u_effective_w_m2k != null) {
    const rp = result.rawPhysics;
    scoreModel = {
      kind: 'u-value',
      formula: 'score = 100 × (1 − U_effective ÷ U_unimproved)',
      explanation:
        'The score measures how well the envelope holds heat: watts lost for every 1°C the inside is warmer than outside, per square metre of wall and roof (the effective U-value). It is compared with an unimproved shelter — the same box with a plain 25 cm concrete/stone wall and no insulation, solved in the same engine. 0% means no better than that; every 10% is 10% less heating needed for the same warmth.',
      totalLossW: round(totalLossW, 1),
      deltaT: rp.delta_t_c,
      heatLossCoeff: rp.heat_loss_coefficient_w_k,
      envelopeArea: rp.envelope_area_m2,
      uEffective: rp.u_effective_w_m2k,
      uReference: rp.u_reference_w_m2k,
      rawScore: round(100 * (1 - rp.u_effective_w_m2k / rp.u_reference_w_m2k), 1),
      finalScore: result.efficiencyScore,
    };
  } else {
    const f = computeCombinedFactor({
      materialCombo: inputs.materialCombo,
      orientation,
      size,
      shape,
      customMaterial: inputs.customMaterial,
    });
    const openingsFactor = computeOpeningsLossFactor(openings);
    const raw = 40 + f.combinedFactor * 55 - (openingsFactor - 1) * 12;
    scoreModel = {
      kind: 'factor',
      formula: 'score = 40 + 55 × (insulation × orientation × shape × size) − 12 × (openings factor − 1), clamped to 30–96',
      explanation:
        'This run used the fast estimator instead of ANSYS, which multiplies together how well the wall resists and stores heat, how much sun the orientation catches, and how compact the shape is.',
      multipliers: {
        insulation: round(f.insulationScore, 3),
        orientation: f.orientationBoost,
        shape: f.shapeFactor,
        size: f.sizeFactor,
        openings: round(openingsFactor, 2),
      },
      rawScore: round(raw, 1),
      finalScore: result.efficiencyScore,
    };
  }

  const factors = [
    {
      key: 'insulation',
      label: 'Wall insulation (U-value)',
      value: round(uWall, 2),
      unit: 'W/m²K',
      rating: rate(uWall, (u) => u <= 0.5, (u) => u <= 1.0),
      detail: `Your wall stack has a total thermal resistance of R = ${round(rWall, 2)} m²K/W (${layerResistances
        .map((l) => `${l.name} ${l.resistance}`)
        .join(' + ')} + surface films ${R_SI + R_SE}). Heat conducts through it at U = 1/R = ${round(uWall, 2)} W/m²K.`,
      science:
        "Fourier's law: conducted heat Q = U × A × ΔT. Halving U halves the heat lost through every square metre of wall. Cold-climate guidance targets U ≈ 0.4 W/m²K or lower.",
    },
    {
      key: 'mass',
      label: 'Thermal mass',
      value: Math.round(thermalMassKJ),
      unit: 'kJ/m²K',
      rating: rate(thermalMassKJ, (m) => m >= 300, (m) => m >= 120),
      detail: `Each square metre of wall stores about ${Math.round(thermalMassKJ)} kJ for every 1°C it warms (ρ × c × thickness).`,
      science:
        'Heavy walls absorb daytime solar heat and release it slowly at night, flattening the indoor temperature swing and delaying the coldest point (thermal lag).',
    },
    {
      key: 'orientation',
      label: 'Solar orientation',
      value: orientation[0].toUpperCase() + orientation.slice(1),
      unit: '',
      rating: orientation === 'south' ? 'good' : orientation === 'north' ? 'poor' : 'fair',
      detail: `Main façade faces ${orientation}. Captured solar energy this day: ${result.totalSolarKwh ?? '—'} kWh.`,
      science: ORIENTATION_NOTES[orientation] || ORIENTATION_NOTES.south,
    },
    {
      key: 'airtightness',
      label: 'Air leakage',
      value: round(ach, 2),
      unit: 'air changes/hr',
      rating: rate(ach, (a) => a <= 1.0, (a) => a <= 2.0),
      detail: `${openings.doors} door(s), ${openings.windows} window(s) and ${openings.ventilation} ventilation replace the indoor air ${round(
        ach,
        2
      )} times an hour — roughly ${Math.round(infiltrationW)} W of heat carried out by leaking air at this temperature difference.`,
      science:
        'Infiltration loss Q ≈ 0.33 × ACH × Volume × ΔT. Every air change dumps a room-full of warmed air outside, so fewer openings and tighter seals cut this directly.',
    },
    {
      key: 'openings',
      label: 'Loss through doors & windows',
      value: share(hf.openingsW || 0),
      unit: '% of total',
      rating: rate(share(hf.openingsW || 0), (s) => s <= 25, (s) => s <= 40),
      detail: `${
        (hf.roofW || 0) < 0
          ? `Roof is gaining ${round(Math.abs(hf.roofW), 0)}W from the sun (offsetting the rest) · `
          : `Roof ${share(hf.roofW || 0)}% · `
      }walls & floor ${share(hf.wallW || 0)}% · openings ${share(hf.openingsW || 0)}% of ${round(totalLossW, 1)} W net.`,
      science:
        'Glazing and doors have far lower thermal resistance than solid walls, so they leak disproportionately for their small area.',
    },
    {
      key: 'comfort',
      label: 'Indoor comfort',
      value: round(insideAvg, 1),
      unit: '°C average',
      rating: rate(
        insideAvg,
        (t) => t >= 18 && t <= 26,
        (t) => (t >= 10 && t < 18) || (t > 26 && t <= 30)
      ),
      detail:
        insideAvg > 26
          ? `Inside averages ${round(insideAvg, 1)}°C against ${round(outsideAvg, 1)}°C outside — warmer than comfortable, so this design would need shading or more ventilation in these conditions.`
          : `Inside averages ${round(insideAvg, 1)}°C against ${round(outsideAvg, 1)}°C outside — a ${round(deltaT, 1)}°C lift from passive design alone.`,
      science:
        'Around 18–24°C is the usual comfort band (up to ~26°C is tolerable). Below ~10°C occupants need supplementary heating; above ~30°C a sealed shelter is overheating.',
    },
  ];

  if (source === 'ansys-live' && result.rawPhysics) {
    const rp = result.rawPhysics;
    factors.push({
      key: 'solver',
      label: 'Solver energy balance',
      value: rp.energy_balance_residual_pct,
      unit: '% residual',
      rating: rp.energy_balance_conserved ? 'good' : rp.energy_balance_residual_pct <= 15 ? 'fair' : 'poor',
      detail: `ANSYS reports an effective envelope R of ${rp.envelope_effective_r_m2_k_w} m²K/W and envelope surface temperatures from ${rp.min_envelope_temp_c}°C to ${rp.max_envelope_temp_c}°C.`,
      science:
        'First Law check: heat in (sun + occupants + equipment) should equal heat out. A small residual means the solved temperature field is physically consistent; a large one means treat the numbers as indicative.',
    });
  }

  // --- Deterministic improvement suggestions, worst factors first ---
  const suggestions = [];
  const byKey = Object.fromEntries(factors.map((f) => [f.key, f]));
  const severity = { poor: 0, fair: 1, good: 2 };
  if (byKey.insulation.rating !== 'good') {
    const hasInsulation = layers.some((l) => l.id === 'pu-foam' || l.id === 'insulated-composite');
    suggestions.push({
      title: hasInsulation ? 'Strengthen the insulation' : 'Add an insulation layer',
      detail: hasInsulation
        ? `Your wall U-value is ${byKey.insulation.value} W/m²K even with insulation. Adding Insulated Composite (k = 0.09) alongside it raises R further and cuts conduction loss proportionally.`
        : `Your wall U-value is ${byKey.insulation.value} W/m²K. Adding PU Foam or Insulated Composite to the stack raises R sharply and cuts conduction loss proportionally.`,
      severity: severity[byKey.insulation.rating],
    });
  }
  if (byKey.orientation.rating !== 'good') {
    suggestions.push({
      title: 'Turn the main façade south',
      detail: 'Facing south captures the low winter sun directly; it is the single cheapest passive-solar improvement.',
      severity: severity[byKey.orientation.rating],
    });
  }
  if (byKey.mass.rating !== 'good') {
    suggestions.push({
      title: 'Add thermal mass on the inside',
      detail: 'A layer of rammed earth, mud brick or stone inside the insulation stores daytime heat and releases it at night.',
      severity: severity[byKey.mass.rating],
    });
  }
  if (byKey.airtightness.rating !== 'good' || byKey.openings.rating !== 'good') {
    suggestions.push({
      title: 'Reduce openings and air leakage',
      detail: `At ${byKey.airtightness.value} air changes/hr, leaking air is a major loss. Fewer or double-glazed windows, a vestibule door, or "low" ventilation will help.`,
      severity: Math.min(severity[byKey.airtightness.rating], severity[byKey.openings.rating]),
    });
  }
  if (shape === 'rectangular') {
    suggestions.push({
      title: 'Consider a more compact shape',
      detail: 'A dome encloses the same space with less surface area, so less envelope is exposed to the cold.',
      severity: 2,
    });
  }
  suggestions.sort((a, b) => a.severity - b.severity);

  return {
    inputsEcho: {
      shape: SHAPE_LABELS[shape] || shape,
      size,
      orientation,
      region: inputs.region || 'ladakh',
      season: inputs.season || 'winter',
      openings,
      layers: layers.map((l) => l.name),
    },
    metrics: {
      rWall: round(rWall, 2),
      uWall: round(uWall, 2),
      thermalMassKJ: Math.round(thermalMassKJ),
      wallAreaM2: round(wallArea, 1),
      volumeM3: round(volume, 1),
      ach: round(ach, 2),
      insideAvg: round(insideAvg, 1),
      outsideAvg: round(outsideAvg, 1),
      deltaT: round(deltaT, 1),
      totalLossW: round(totalLossW, 1),
      estimatedWallConductionW: Math.round(wallConductionW),
      estimatedInfiltrationW: Math.round(infiltrationW),
      totalSolarKwh: result.totalSolarKwh,
    },
    score: scoreModel,
    factors,
    suggestions: suggestions.slice(0, 4),
    source,
  };
}
