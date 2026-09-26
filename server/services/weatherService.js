/**
 * Weather Service
 * ===============
 * Smart India Hackathon (SIH 2026) — Passive Thermal Shelter System
 *
 * Sources real climate data from Open-Meteo's free, key-less archive API
 * (https://open-meteo.com) instead of the fully hardcoded tables used
 * previously. Falls back to a static approximation (derived from the
 * region's elevation via a standard lapse rate) if the network call fails
 * or times out, so the app still works offline / air-gapped for demos.
 */
import regions from '../mockData/regions.json' with { type: 'json' };
import staticClimate from '../mockData/climateData.json' with { type: 'json' };

const ARCHIVE_URL = 'https://archive-api.open-meteo.com/v1/archive';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const FETCH_TIMEOUT_MS = 8000;
const CACHE_TTL_MS = 1000 * 60 * 60; // 1 hour for historical weeks
const LIVE_CACHE_TTL_MS = 1000 * 60 * 15; // Open-Meteo refreshes "current" every 15 min

// Must match DATE_RANGE_PRESETS in client/src/context/SimulationContext.jsx.
// 'live' = today's actual weather; the rest are real past weeks.
const DATE_WINDOWS = {
  'jan1-7': { start: '01-01', end: '01-07', label: 'Jan 1–7' },
  'jan8-14': { start: '01-08', end: '01-14', label: 'Jan 8–14' },
  'dec15-21': { start: '12-15', end: '12-21', label: 'Dec 15–21' },
  'jul1-7': { start: '07-01', end: '07-07', label: 'Jul 1–7' },
  'jul8-14': { start: '07-08', end: '07-14', label: 'Jul 8–14' },
  'jun20-26': { start: '06-20', end: '06-26', label: 'Jun 20–26' },
};
const DEFAULT_WINDOW = { winter: 'jan8-14', summer: 'jul8-14' };

// Picks the most recent year in which this window has actually finished —
// the archive API lags real time by ~5 days, so only reach back a year for
// a window that genuinely hasn't happened yet this year.
const ARCHIVE_LAG_BUFFER_DAYS = 6;
function referenceYearFor(window) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const [endMonth, endDay] = window.end.split('-').map(Number);
  const windowEndThisYear = new Date(currentYear, endMonth - 1, endDay);
  const availableFrom = new Date(windowEndThisYear.getTime() + ARCHIVE_LAG_BUFFER_DAYS * 86400000);
  return now >= availableFrom ? currentYear : currentYear - 1;
}

function dayOfYear(date) {
  return Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) / 86400000);
}

// Ladakh's cold season runs roughly Oct–Mar.
export function seasonForDate(date = new Date()) {
  const m = date.getMonth() + 1;
  return m >= 4 && m <= 9 ? 'summer' : 'winter';
}

const cache = new Map();

function average(arr) {
  return arr.reduce((a, b) => a + b, 0) / (arr.length || 1);
}

/** Groups an hourly array (N days * 24h) into a 24-value hour-of-day average. */
function hourlyDiurnalAverage(values) {
  const buckets = Array.from({ length: 24 }, () => []);
  values.forEach((v, i) => {
    if (typeof v === 'number' && !Number.isNaN(v)) buckets[i % 24].push(v);
  });
  return buckets.map((b) => (b.length ? Number(average(b).toFixed(2)) : 0));
}

function deriveFallback(regionKey, season) {
  const staticEntry = staticClimate[regionKey]?.[season];
  if (staticEntry) return { ...staticEntry, source: 'static-fallback' };

  // No hardcoded entry for this region — approximate from Ladakh using a
  // standard environmental lapse rate (~6.5°C per 1000m elevation gain).
  const base = staticClimate.ladakh[season];
  const region = regions[regionKey];
  const baseRegion = regions.ladakh;
  const elevationDeltaM = (region?.elevationM ?? baseRegion.elevationM) - baseRegion.elevationM;
  const tempDelta = -(elevationDeltaM / 1000) * 6.5;

  return {
    label: `${region?.label ?? regionKey} — ${season[0].toUpperCase()}${season.slice(1)}`,
    avgTemp: Number((base.avgTemp + tempDelta).toFixed(1)),
    solarIrradiance: base.solarIrradiance,
    windSpeed: base.windSpeed,
    cloudCover: base.cloudCover,
    dateRangeDefault: base.dateRangeDefault,
    ambientTemp: {
      hours: base.ambientTemp.hours,
      values: base.ambientTemp.values.map((v) => Number((v + tempDelta).toFixed(1))),
    },
    solarFlux: base.solarFlux,
    source: 'derived-fallback',
  };
}

const HOURLY_FIELDS = 'temperature_2m,shortwave_radiation,wind_speed_10m,cloud_cover';

function baseParams(url, region) {
  url.searchParams.set('latitude', region.latitude);
  url.searchParams.set('longitude', region.longitude);
  // Without this Open-Meteo uses its ~9 km grid cell's terrain height, which
  // in mountains can be hundreds of metres off — and temperature with it.
  url.searchParams.set('elevation', region.elevationM);
  url.searchParams.set('hourly', HOURLY_FIELDS);
  url.searchParams.set('wind_speed_unit', 'ms');
  url.searchParams.set('timezone', 'auto');
}

async function getJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`Open-Meteo request failed: ${res.status}`);
  return res.json();
}

function profileFromHourly(hourly, days) {
  if (!hourly?.temperature_2m?.length) throw new Error('Open-Meteo returned no hourly data');
  const ambientValues = hourlyDiurnalAverage(hourly.temperature_2m);
  const solarValues = hourlyDiurnalAverage(hourly.shortwave_radiation);
  const numeric = (arr) => arr.filter((v) => typeof v === 'number');
  // Annualized solar irradiance (kWh/m²/year) from the sampled days.
  const dailyKwhPerM2 = hourly.shortwave_radiation.reduce((a, b) => a + (b || 0), 0) / 1000 / days;
  return {
    avgTemp: Number(average(ambientValues).toFixed(1)),
    solarIrradiance: Math.round(dailyKwhPerM2 * 365),
    windSpeed: Number(average(numeric(hourly.wind_speed_10m)).toFixed(1)),
    cloudCover: Number(average(numeric(hourly.cloud_cover)).toFixed(0)),
    ambientTemp: { hours: Array.from({ length: 24 }, (_, i) => i), values: ambientValues },
    solarFlux: { hours: Array.from({ length: 24 }, (_, i) => i), values: solarValues },
  };
}

async function fetchLive(regionKey) {
  const region = regions[regionKey];
  if (!region) throw new Error(`Unknown region: ${regionKey}`);
  const url = new URL(FORECAST_URL);
  baseParams(url, region);
  url.searchParams.set('current', 'temperature_2m,wind_speed_10m,cloud_cover,shortwave_radiation');
  url.searchParams.set('forecast_days', '1');
  const data = await getJson(url);

  const profile = profileFromHourly(data.hourly, 1);
  const today = new Date(data.current?.time || Date.now());
  const season = seasonForDate(today);
  return {
    ...profile,
    label: `${region.label} — live today (Open-Meteo)`,
    season,
    latitude: region.latitude,
    dayOfYear: dayOfYear(today),
    current: data.current
      ? {
          temp: data.current.temperature_2m,
          windSpeed: data.current.wind_speed_10m,
          cloudCover: data.current.cloud_cover,
          observedAt: data.current.time,
        }
      : null,
    source: 'open-meteo-live',
  };
}

async function fetchArchiveWindow(regionKey, windowKey) {
  const region = regions[regionKey];
  const window = DATE_WINDOWS[windowKey];
  if (!region) throw new Error(`Unknown region: ${regionKey}`);
  const year = referenceYearFor(window);
  const url = new URL(ARCHIVE_URL);
  baseParams(url, region);
  url.searchParams.set('start_date', `${year}-${window.start}`);
  url.searchParams.set('end_date', `${year}-${window.end}`);
  const data = await getJson(url);
  const [m, d] = window.start.split('-').map(Number);
  return {
    ...profileFromHourly(data.hourly, 7),
    label: `${region.label} — ${window.label} ${year} (Open-Meteo)`,
    latitude: region.latitude,
    dayOfYear: dayOfYear(new Date(year, m - 1, d + 3)), // middle of the 7-day window
    source: 'open-meteo',
  };
}

export async function getClimateProfile(region, season, dateRange) {
  const regionKey = (region || 'ladakh').toLowerCase();
  const seasonKey = (season || 'winter').toLowerCase();
  const isLive = dateRange === 'live';
  const windowKey = DATE_WINDOWS[dateRange] ? dateRange : DEFAULT_WINDOW[seasonKey] || DEFAULT_WINDOW.winter;
  const cacheKey = `${regionKey}_${isLive ? 'live' : windowKey}`;

  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.at < (isLive ? LIVE_CACHE_TTL_MS : CACHE_TTL_MS)) return cached.value;

  try {
    const value = isLive ? await fetchLive(regionKey) : { ...(await fetchArchiveWindow(regionKey, windowKey)), season: seasonKey };
    cache.set(cacheKey, { at: Date.now(), value });
    return value;
  } catch (err) {
    console.warn(`[weatherService] Weather fetch failed for ${cacheKey}: ${err.message}. Using fallback.`);
    const fallbackSeason = isLive ? seasonForDate() : seasonKey;
    // Not cached, so the next request retries the network.
    return { ...deriveFallback(regionKey, fallbackSeason), season: fallbackSeason };
  }
}

export function listRegions() {
  return Object.entries(regions).map(([value, r]) => ({
    value,
    label: r.label,
    latitude: r.latitude,
    longitude: r.longitude,
    elevationM: r.elevationM,
  }));
}
