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

/**
 * Calls the ANSYS FastAPI microservice to perform a real FEA simulation.
 * @param {Object} params - { materialCombo, orientation, size, shape, region, season }
 * @returns {Promise<Object>} raw response from ANSYS FastAPI service
 */
// Ventilation level -> air changes per hour, matching simulationService.js's VENTILATION_ACH.
const VENTILATION_ACH = { low: 0.8, medium: 1.5, high: 2.6 };

export async function requestAnsysSimulation(params) {
  const url = `${config.ansysServiceUrl}/simulate`;

  const openings = params.openings || {};
  const baseAch = VENTILATION_ACH[(openings.ventilation || 'medium').toLowerCase()] ?? VENTILATION_ACH.medium;
  const doors = Number.isFinite(Number(openings.doors)) ? Number(openings.doors) : 1;
  const windows = Number.isFinite(Number(openings.windows)) ? Number(openings.windows) : 2;
  // More doors/windows increase infiltration on top of the ventilation-level baseline.
  const airChangesPerHour = Number((baseAch * (1 + doors * 0.05 + windows * 0.03)).toFixed(2));

  // User-typed climate override, if any — maps onto the FastAPI schema's
  // optional override fields (ambient_temp_c etc.), which take precedence
  // over the region/season-derived climate on the physics side.
  const climateOverride = params.climateOverride || {};
  const overrideFields = {};
  if (Number.isFinite(Number(climateOverride.avgTemp))) {
    overrideFields.ambient_temp_c = Number(climateOverride.avgTemp);
  }
  if (Number.isFinite(Number(climateOverride.solarIrradiance))) {
    // Rough peak-irradiance approximation from an annualized kWh/m²/y figure
    // (divide by days/year and an effective ~5.5 peak-sun-hours/day).
    overrideFields.solar_irradiance_peak_w_m2 = Number(
      ((Number(climateOverride.solarIrradiance) / 365 / 5.5) * 1000).toFixed(0)
    );
  }
  if (Number.isFinite(Number(climateOverride.windSpeed))) {
    overrideFields.wind_speed_m_s = Number(climateOverride.windSpeed);
  }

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
    ...overrideFields,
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
