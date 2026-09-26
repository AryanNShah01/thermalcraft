import axios from 'axios';

// The only place in the client that knows an HTTP API exists.
// Components must go through these functions — never import mock JSON directly —
// so the data source (mock / DB / live ANSYS) can change without touching the UI.
const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api',
});

/** @returns {Promise<import('./schema').Material[]>} */
export async function fetchMaterials() {
  const { data } = await http.get('/materials');
  return data;
}

/** @returns {Promise<Array<{value:string,label:string,latitude:number,longitude:number,elevationM:number}>>} */
export async function fetchRegions() {
  const { data } = await http.get('/regions');
  return data;
}

/** @returns {Promise<import('./schema').ClimateProfile>} */
export async function fetchClimate(region, season, dateRange) {
  const { data } = await http.get('/climate', { params: { region, season, dateRange } });
  return data;
}

/** @returns {Promise<import('./schema').SimulationResult>} */
export async function fetchSimulationResult({ materialCombo, orientation, size, shape, region, season, dateRange, openings, climateOverride, customMaterial }) {
  const { data } = await http.get('/simulation-result', {
    params: {
      materialCombo,
      orientation,
      size,
      shape,
      region,
      season,
      dateRange,
      openings: openings ? JSON.stringify(openings) : undefined,
      climateOverride: climateOverride ? JSON.stringify(climateOverride) : undefined,
      customMaterial: customMaterial ? JSON.stringify(customMaterial) : undefined,
    },
  });
  return data;
}

/** @returns {Promise<import('./schema').SimulationResult>} */
export async function runSimulation({ materialCombo, orientation, size, shape, region, season, dateRange, openings, climateOverride, customMaterial }) {
  const { data } = await http.post('/run-simulation', {
    materialCombo,
    orientation,
    size,
    shape,
    region,
    season,
    dateRange,
    openings,
    climateOverride,
    customMaterial,
  });
  return data;
}

/** Sweeps geometry x orientation x material combos and returns a ranked comparison. */
export async function fetchComparison({ region, season, size, openings }) {
  const { data } = await http.get('/compare', {
    params: { region, season, size, openings: openings ? JSON.stringify(openings) : undefined },
  });
  return data;
}

/** Physics explanation of a result: score formula, rated factors, suggestions. */
export async function fetchAnalysis({ inputs, result }) {
  const { data } = await http.post('/analysis', { inputs, result });
  return data;
}

/** Plain-language AI summary (Gemini, with a rule-based fallback server-side). */
export async function fetchSummary({ inputs, result }) {
  const { data } = await http.post('/summary', { inputs, result });
  return data;
}

/** Recent persisted simulation runs. */
export async function fetchHistory(limit = 10) {
  const { data } = await http.get('/history', { params: { limit } });
  return data;
}
