/**
 * ANSYS Python FastAPI Service Client
 * ====================================
 * Smart India Hackathon (SIH 2026) — Passive Thermal Shelter System
 *
 * Communicates with the FastAPI microservice running the Phase 7 PyMAPDL physics engine.
 */

import { config } from '../config.js';

/**
 * Checks if the ANSYS FastAPI microservice is reachable and healthy.
 * @returns {Promise<boolean>}
 */
export async function isAnsysAvailable() {
  try {
    const res = await fetch(`${config.ansysServiceUrl}/health`, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return false;
    const data = await res.json();
    return data.status === 'healthy';
  } catch (err) {
    return false;
  }
}

// Ventilation level -> air changes per hour, matching simulationService.js's VENTILATION_ACH.
const VENTILATION_ACH = { low: 0.8, medium: 1.5, high: 2.6 };

/**
 * @param {Object} params  simulation inputs
 * @param {Object} climate the resolved weather profile (weatherService, with any
 *   user override already applied) — sent in full so ANSYS solves against the
 *   exact conditions shown in the input panel, not its own built-in table.
 */
export async function requestAnsysSimulation(params, climate) {
  const url = `${config.ansysServiceUrl}/simulate`;

  const openings = params.openings || {};
  const baseAch = VENTILATION_ACH[(openings.ventilation || 'medium').toLowerCase()] ?? VENTILATION_ACH.medium;
  const doors = Number.isFinite(Number(openings.doors)) ? Number(openings.doors) : 1;
  const windows = Number.isFinite(Number(openings.windows)) ? Number(openings.windows) : 2;
  // More doors/windows increase infiltration on top of the ventilation-level baseline.
  const airChangesPerHour = Number((baseAch * (1 + doors * 0.05 + windows * 0.03)).toFixed(2));

  const climateFields = {};
  if (climate?.ambientTemp?.values?.length === 24) {
    climateFields.ambient_hourly_c = climate.ambientTemp.values;
    climateFields.ambient_temp_c = climate.avgTemp;
  }
  // The service derives the steady-state (24h-mean) solar load from this.
  if (climate?.solarFlux?.values?.length === 24) {
    climateFields.solar_hourly_w_m2 = climate.solarFlux.values;
  }
  if (Number.isFinite(Number(climate?.windSpeed))) {
    climateFields.wind_speed_m_s = Number(climate.windSpeed);
  }
  if (Number.isFinite(Number(climate?.latitude))) climateFields.latitude = Number(climate.latitude);
  if (Number.isFinite(Number(climate?.dayOfYear))) climateFields.day_of_year = Number(climate.dayOfYear);

  // Custom material properties, if the wall assembly includes a user-typed
  // 'custom' layer — mapped onto the FastAPI schema's custom_* fields, which
  // take precedence over the built-in material property table for that layer.
  const customMaterial = params.customMaterial || {};
  const customFields = {};
  if (Number.isFinite(Number(customMaterial.thermalConductivity))) {
    customFields.custom_conductivity_w_m_k = Number(customMaterial.thermalConductivity);
  }
  if (Number.isFinite(Number(customMaterial.density))) {
    customFields.custom_density_kg_m3 = Number(customMaterial.density);
  }
  if (Number.isFinite(Number(customMaterial.heatCapacity))) {
    customFields.custom_specific_heat_j_kg_k = Number(customMaterial.heatCapacity) * 1000;
  }
  if (Number.isFinite(Number(customMaterial.thicknessCm))) {
    customFields.custom_thickness_m = Number(customMaterial.thicknessCm) / 100;
  }

  const payload = {
    materialCombo: params.materialCombo || 'rammed-earth',
    orientation: params.orientation || 'south',
    size: params.size || 'medium',
    shape: params.shape || 'dome',
    region: params.region || 'ladakh',
    season: params.season || 'winter',
    air_changes_per_hour: airChangesPerHour,
    doors,
    windows,
    ...climateFields,
    ...customFields,
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(config.ansysTimeoutMs),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`ANSYS service error (${response.status}): ${errText}`);
  }

  return await response.json();
}
