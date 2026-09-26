import { Router } from 'express';
import { getResult, getMaterials, getClimate } from '../services/simulationService.js';
import { listRegions } from '../services/weatherService.js';
import { compareConfigurations } from '../services/optimizationService.js';
import { recordRun, listRuns } from '../services/historyService.js';
import { analyzeResult } from '../services/analysisService.js';
import { summarizeResult } from '../services/summaryService.js';
import { config } from '../config.js';

const router = Router();

function parseJsonParam(source) {
  if (!source) return undefined;
  if (typeof source === 'object' && !Array.isArray(source)) return source;
  try {
    return JSON.parse(source);
  } catch {
    return undefined;
  }
}

router.get('/materials', (req, res) => {
  res.json(getMaterials());
});

router.get('/regions', (req, res) => {
  res.json(listRegions());
});

router.get('/climate', async (req, res) => {
  const { region, season, dateRange } = req.query;
  res.json(await getClimate(region, season, dateRange));
});

router.get('/simulation-result', async (req, res) => {
  const { materialCombo, orientation, size, shape, region, season, dateRange, openings, climateOverride, customMaterial } =
    req.query;
  const result = await getResult({
    materialCombo,
    orientation,
    size,
    shape,
    region,
    season,
    dateRange,
    openings: parseJsonParam(openings),
    climateOverride: parseJsonParam(climateOverride),
    customMaterial: parseJsonParam(customMaterial),
  });
  res.json(result);
});

// Runs full simulation via ANSYS MAPDL (or mock fallback)
router.post('/run-simulation', async (req, res) => {
  const { materialCombo, orientation, size, shape, region, season, dateRange, openings, climateOverride, customMaterial } =
    req.body || {};
  if (config.simulationMode === 'mock') {
    const delayMs = 1000 + Math.round(Math.random() * 1000);
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  const params = { materialCombo, orientation, size, shape, region, season, dateRange, openings, climateOverride, customMaterial };
  const result = await getResult(params);
  recordRun(params, result);
  res.json(result);
});

// Optimization / Comparison: sweeps geometry x orientation x material combos
// and returns a ranked list plus the genuinely computed best configuration.
router.get('/compare', async (req, res) => {
  const { region, season, size, openings } = req.query;
  const comparison = compareConfigurations({ region, season, size, openings: parseJsonParam(openings) });
  res.json(comparison);
});

// Physics-grounded explanation of a result: score formula, rated factors, suggestions.
router.post('/analysis', (req, res) => {
  const { inputs, result } = req.body || {};
  if (!result) return res.status(400).json({ error: 'result is required' });
  res.json(analyzeResult(inputs, result));
});

// Plain-language AI summary (Gemini) layered on the analysis above.
router.post('/summary', async (req, res) => {
  const { inputs, result } = req.body || {};
  if (!result) return res.status(400).json({ error: 'result is required' });
  const analysis = analyzeResult(inputs, result);
  res.json(await summarizeResult(inputs, result, analysis));
});

// Recent simulation run history (persisted in SQLite).
router.get('/history', (req, res) => {
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  res.json(listRuns(limit));
});

export default router;
