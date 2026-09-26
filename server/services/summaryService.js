/**
 * AI Result Summary (Gemini)
 * ==========================
 * Sends the deterministic physics analysis (analysisService.js) to Gemini
 * and asks for a short, plain-language summary plus concrete optimizations.
 * Without GEMINI_API_KEY — or if the call fails — it returns a rule-based
 * summary built from the same analysis, labelled as such, so the Results
 * page never breaks on a missing key or a network hiccup.
 */
import { GoogleGenAI, ApiError } from '@google/genai';

// Latest stable Flash per ai.google.dev/gemini-api/docs/models (checked Sep 2026);
// the 2.5 generation is restricted to accounts that already used it.
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
// gemini-3.8-flash occasionally returns 503 "high demand" at peak times —
// a real, transient capacity issue on Google's side, not an auth or request
// problem. One retry on a smaller, less-contended model in the same family
// turns a would-be fallback-to-rule-based into a still-live AI answer.
const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite';
const TIMEOUT_MS = 30000;

const SYSTEM_INSTRUCTION = `You are a building-physics advisor inside ThermalCraft, a tool that helps ordinary people (not engineers) design passive-solar shelters for cold, high-altitude places like Ladakh.

You receive one simulation's inputs, its results, and a pre-computed physics analysis. Write for a non-expert:
- "summary": 3-4 sentences. Say how warm the shelter stays compared with outside, what the efficiency score means (use scoreModel.meaning — do not invent another interpretation), and the one or two design choices that most drove the result. Refer to the user's actual choices (shape, orientation, materials, openings) by name.
- "optimizations": 3 or 4 specific changes this user could make next, ordered by expected impact. Each needs a short "title", a 1-2 sentence "detail" explaining the physics simply, and an "impact" of "high", "medium" or "low".

Only use numbers that appear in the data you are given; never invent measurements or percentages. Do not suggest changes the user has already made (e.g. don't say "face south" if orientation is already south). Keep the tone warm and practical.`;

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    optimizations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          detail: { type: 'string' },
          impact: { type: 'string', enum: ['high', 'medium', 'low'] },
        },
        required: ['title', 'detail', 'impact'],
      },
    },
  },
  required: ['summary', 'optimizations'],
};

const cache = new Map();
let client = null;

function getClient() {
  if (!process.env.GEMINI_API_KEY) return null;
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

function ruleBasedSummary(analysis, result) {
  const m = analysis.metrics;
  const weakest = analysis.factors.filter((f) => f.rating === 'poor').map((f) => f.label.toLowerCase());
  const strongest = analysis.factors.filter((f) => f.rating === 'good').map((f) => f.label.toLowerCase());
  const e = analysis.inputsEcho;

  const parts = [
    `Your ${e.size} ${e.shape.toLowerCase()} facing ${e.orientation}, built from ${e.layers.join(' + ')}, keeps the inside at about ${m.insideAvg}°C while it is ${m.outsideAvg}°C outside — a ${m.deltaT}°C lift with no active heating.`,
    analysis.score.kind === 'u-value'
      ? `It scored ${result.efficiencyScore}%, meaning its walls and roof lose ${result.efficiencyScore}% less heat per degree than an unimproved concrete shelter of the same size.`
      : `Its quick-estimate score is ${result.efficiencyScore}.`,
  ];
  if (strongest.length) parts.push(`Working in your favour: ${strongest.slice(0, 2).join(' and ')}.`);
  if (weakest.length) parts.push(`Biggest weak spot: ${weakest[0]}.`);

  return {
    summary: parts.join(' '),
    optimizations: analysis.suggestions.slice(0, 4).map((s) => ({
      title: s.title,
      detail: s.detail,
      impact: s.severity === 0 ? 'high' : s.severity === 1 ? 'medium' : 'low',
    })),
  };
}

export async function summarizeResult(inputs, result, analysis) {
  const cacheKey = JSON.stringify({ inputs, id: result.id, score: result.efficiencyScore, loss: analysis.metrics.totalLossW });
  if (cache.has(cacheKey)) return cache.get(cacheKey);

  const ai = getClient();
  if (!ai) {
    return {
      ...ruleBasedSummary(analysis, result),
      source: 'rule-based',
      note: 'Set GEMINI_API_KEY in server/.env to get an AI-written summary.',
    };
  }

  const payload = {
    inputs: analysis.inputsEcho,
    results: {
      efficiencyScore: result.efficiencyScore,
      energySavedPercent: result.energySavedPercent,
      totalSolarKwh: result.totalSolarKwh,
      heatFlowW: result.heatFlow,
      dataSource: result.source === 'ansys-live' ? 'real ANSYS MAPDL finite-element solve' : 'fast estimator',
    },
    physics: analysis.metrics,
    scoreModel: { formula: analysis.score.formula, meaning: analysis.score.explanation, rawScore: analysis.score.rawScore },
    factorRatings: analysis.factors.map(({ label, value, unit, rating }) => ({ label, value, unit, rating })),
  };

  const attempt = async (model) => {
    const response = await ai.models.generateContent({
      model,
      contents: `Simulation data:\n${JSON.stringify(payload, null, 2)}`,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseJsonSchema: RESPONSE_SCHEMA,
        temperature: 0.4,
        abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      },
    });
    const parsed = JSON.parse(response.text || '{}');
    if (typeof parsed.summary !== 'string' || !Array.isArray(parsed.optimizations)) {
      throw new Error('Gemini returned an unexpected shape');
    }
    return { summary: parsed.summary, optimizations: parsed.optimizations.slice(0, 4), source: 'gemini', model };
  };

  let lastReason;
  for (const model of [MODEL, FALLBACK_MODEL]) {
    try {
      const out = await attempt(model);
      cache.set(cacheKey, out);
      return out;
    } catch (err) {
      lastReason = err instanceof ApiError ? `Gemini API error ${err.status}` : err.message;
      // Only worth retrying on a transient capacity issue — a real request
      // problem (bad schema, auth, quota) will fail on the fallback too.
      if (!(err instanceof ApiError) || err.status !== 503 || model === FALLBACK_MODEL) break;
      console.warn(`[summaryService] ${lastReason} on ${model} — retrying on ${FALLBACK_MODEL}.`);
    }
  }

  console.warn(`[summaryService] ${lastReason} — using rule-based summary.`);
  return {
    ...ruleBasedSummary(analysis, result),
    source: 'rule-based',
    note: `AI summary unavailable (${lastReason}); showing an automated summary instead.`,
  };
}
