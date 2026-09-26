"""
FastAPI ANSYS Simulation Service Core
=====================================
Smart India Hackathon (SIH 2026) — Passive Thermal Shelter System

Bridges HTTP REST API requests to the ANSYS MAPDL Physics Engine.
"""

import math
import sys
from pathlib import Path
from typing import Dict, Any, List

# Ensure 'Ansys simulation' root is in sys.path
APP_DIR = Path(__file__).resolve().parent.parent
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

from engine.schemas import (
    SimulationInput,
    ClimateInput,
    SiteInput,
    ShelterGeometry,
    EnvelopeAssembly,
    MaterialLayer,
    InternalLoads,
    VentilationInput,
    SimulationSettings,
    SimulationMode,
    SimulationResult,
    SolverStatus,
)
from engine.physics_engine import run_simulation
from .schemas import (
    SimulationRequest,
    SimulationResponse,
    TimeSeriesData,
    SolarEnergyData,
    HeatFlowData,
    VerticalProfilePoint,
)


# Known material library properties
MATERIAL_DB: Dict[str, Dict[str, float]] = {
    "rammed-earth": {
        "conductivity": 0.27,
        "density": 1994.0,
        "specific_heat": 1000.0,
        "thickness_m": 0.30,
    },
    "pu-foam": {
        "conductivity": 0.033,  # Rigid polyurethane insulation panel
        "density": 45.0,
        "specific_heat": 1450.0,
        "thickness_m": 0.20,
    },
    "pcm": {
        "conductivity": 0.15,
        "density": 860.0,
        "specific_heat": 1500.0,
        "thickness_m": 0.05,
    },
    "insulated-composite": {
        "conductivity": 0.09,
        "density": 420.0,
        "specific_heat": 2100.0,
        "thickness_m": 0.25,
    },
    "stone-masonry": {
        "conductivity": 1.7,
        "density": 2600.0,
        "specific_heat": 920.0,
        "thickness_m": 0.45,
    },
    "mud-brick": {
        "conductivity": 0.46,
        "density": 1600.0,
        "specific_heat": 840.0,
        "thickness_m": 0.35,
    },
}

# Standard Climate baseline hourly profiles
CLIMATE_HOURLY = {
    "ladakh_winter": {
        "avg_temp": -18.2,
        "peak_solar": 720.0,
        "wind_speed": 14.5,
        "ambient_hours": list(range(24)),
        "ambient_values": [-20.5,-21.2,-21.8,-22.1,-22.3,-22.0,-21.0,-19.2,-17.0,-15.1,-13.6,-12.8,-12.4,-12.6,-13.5,-15.0,-16.8,-18.2,-19.1,-19.7,-20.0,-20.2,-20.3,-20.4],
        "solar_hours": list(range(24)),
        "solar_values_w_m2": [0,0,0,0,0,0,15,120,310,480,610,690,720,700,600,460,290,110,10,0,0,0,0,0],
    },
    "ladakh_summer": {
        "avg_temp": 11.4,
        "peak_solar": 920.0,
        "wind_speed": 8.2,
        "ambient_hours": list(range(24)),
        "ambient_values": [4.2,3.5,2.9,2.6,2.8,3.6,5.5,8.2,11.0,13.8,16.2,18.0,19.1,19.6,19.2,18.0,16.1,13.9,11.5,9.2,7.4,6.1,5.2,4.6],
        "solar_hours": list(range(24)),
        "solar_values_w_m2": [0,0,0,0,0,40,180,380,560,720,840,900,920,890,800,650,470,270,90,0,0,0,0,0],
    }
}

# Elevation (m) for regions without a dedicated hourly profile above. Used to
# approximate their climate from the Ladakh baseline via a standard
# environmental lapse rate, mirroring server/services/weatherService.js on
# the Node side (which additionally pulls live data from Open-Meteo).
REGION_ELEVATION_M = {
    "ladakh": 3500.0,
    "siachen": 5400.0,
    "spiti": 3800.0,
    "kaza": 3650.0,
}
LAPSE_RATE_C_PER_1000M = 6.5
LEH_ANNUAL_MEAN_AIR_C = 5.5

# Effective U-value (heat loss per m² of envelope per °C) of an "unimproved"
# shelter, measured with this same engine: medium box, plain 25 cm concrete /
# stone wall (k = 1.7 W/mK), no insulation, 1 door + 2 windows, medium
# airflow, south-facing, Leh Jan 1-7 2026 weather. Re-measure and update this
# whenever the physics engine's heat balance changes (geometry, boundary
# conditions, window/door area, etc.) — it is not a universal constant.
# Varies with wind, sun and orientation, which is why scores are clamped at 0.
U_REFERENCE_W_M2K = 1.179


def _climate_for(region: str, season: str) -> Dict[str, Any]:
    key = f"{region}_{season}"
    if key in CLIMATE_HOURLY:
        return CLIMATE_HOURLY[key]

    baseline = CLIMATE_HOURLY.get(f"ladakh_{season}", CLIMATE_HOURLY["ladakh_winter"])
    elevation_delta = REGION_ELEVATION_M.get(region, REGION_ELEVATION_M["ladakh"]) - REGION_ELEVATION_M["ladakh"]
    temp_delta = -(elevation_delta / 1000.0) * LAPSE_RATE_C_PER_1000M

    return {
        **baseline,
        "avg_temp": baseline["avg_temp"] + temp_delta,
        "ambient_values": [v + temp_delta for v in baseline["ambient_values"]],
    }


def _resolve_climate(req: SimulationRequest) -> Dict[str, Any]:
    """Real weather sent by the backend when available, else the built-in table."""
    base = _climate_for((req.region or "ladakh").lower(), (req.season or "winter").lower())
    ambient = req.ambient_hourly_c if req.ambient_hourly_c and len(req.ambient_hourly_c) == 24 else None
    solar = req.solar_hourly_w_m2 if req.solar_hourly_w_m2 and len(req.solar_hourly_w_m2) == 24 else None
    if ambient is None and solar is None:
        return base
    hours = list(range(24))
    return {
        **base,
        "avg_temp": sum(ambient) / 24.0 if ambient else base["avg_temp"],
        "ambient_hours": hours,
        "ambient_values": [float(v) for v in ambient] if ambient else base["ambient_values"],
        "peak_solar": max(solar) if solar else base["peak_solar"],
        "solar_hours": hours,
        "solar_values_w_m2": [float(v) for v in solar] if solar else base["solar_values_w_m2"],
    }


DEFAULT_LATITUDE = 34.16  # Leh
DEFAULT_DAY_OF_YEAR = {"winter": 15, "summer": 196}
# Clock (IST, 82.5°E meridian) runs ~20 min ahead of local solar time at ~77.6°E.
SOLAR_TIME_OFFSET_H = -0.33
WINDOW_AREA_M2 = 0.81  # one 0.9 × 0.9 m window
DOOR_AREA_M2 = 1.8     # one 0.9 × 2.0 m door


def _erbs_diffuse_fraction(kt: float) -> float:
    """Diffuse share of global horizontal irradiance (Erbs et al., 1982)."""
    if kt <= 0.22:
        return 1.0 - 0.09 * kt
    if kt <= 0.80:
        return 0.9511 - 0.1604 * kt + 4.388 * kt ** 2 - 16.638 * kt ** 3 + 12.336 * kt ** 4
    return 0.165


def vertical_irradiance_by_compass(ghi_hourly: List[float], latitude_deg: float, day_of_year: int) -> Dict[float, float]:
    """24h-mean irradiance [W/m²] on a vertical surface facing each compass heading.

    Each hour's measured horizontal irradiance is split into direct and diffuse
    parts (Erbs), then projected onto the wall with the real sun position for
    the site's latitude and date (isotropic sky + ground reflection). This is
    what makes a south-facing window catch the low winter sun.
    """
    phi = math.radians(latitude_deg)
    decl = math.radians(23.45 * math.sin(math.radians(360.0 * (284 + day_of_year) / 365.0)))
    e0 = 1367.0 * (1.0 + 0.033 * math.cos(math.radians(360.0 * day_of_year / 365.0)))
    albedo = 0.3 if day_of_year < 80 or day_of_year > 300 else 0.2  # winter frost/snow patches
    headings = [float(h) for h in range(0, 360, 45)]
    totals = {h: 0.0 for h in headings}

    for hour, ghi in enumerate(ghi_hourly):
        if ghi <= 0:
            continue
        # Open-Meteo hourly radiation is the mean over the preceding hour.
        omega = math.radians(15.0 * (hour - 0.5 + SOLAR_TIME_OFFSET_H - 12.0))
        s_east = -math.cos(decl) * math.sin(omega)
        s_north = math.cos(phi) * math.sin(decl) - math.sin(phi) * math.cos(decl) * math.cos(omega)
        s_up = math.sin(phi) * math.sin(decl) + math.cos(phi) * math.cos(decl) * math.cos(omega)
        if s_up <= 0.02:
            dhi, dni = ghi, 0.0
        else:
            kt = min(1.0, ghi / (e0 * s_up))
            dhi = ghi * _erbs_diffuse_fraction(kt)
            dni = (ghi - dhi) / s_up
        for h in headings:
            cos_inc = math.sin(math.radians(h)) * s_east + math.cos(math.radians(h)) * s_north
            totals[h] += dni * max(0.0, cos_inc) + 0.5 * dhi + 0.5 * albedo * ghi

    return {h: round(v / 24.0, 2) for h, v in totals.items()}


def build_combo_key(req: SimulationRequest) -> str:
    combo = (req.materialCombo or "rammed-earth").lower()
    o = (req.orientation or "south").lower()
    s = (req.size or "medium").lower()
    sh = (req.shape or "dome").lower()
    return f"{combo}_{o}_{s}_{sh}"


def map_request_to_physics_input(req: SimulationRequest) -> SimulationInput:
    """Translates high-level UI simulation parameters into rigorous FEA inputs."""
    # 1. Climate Setup
    base_climate = _resolve_climate(req)

    amb_temp = req.ambient_temp_c if req.ambient_temp_c is not None else base_climate["avg_temp"]
    # The solve is steady-state against the 24h MEAN ambient, so the solar
    # load must be the 24h MEAN irradiance too. Feeding the noon peak here
    # applies midday sun around the clock (sol-air on the roof alone was
    # ~+50°C on a calm day) and grossly overheats the interior.
    mean_solar = sum(base_climate["solar_values_w_m2"]) / 24.0
    peak_solar = req.solar_irradiance_peak_w_m2 if req.solar_irradiance_peak_w_m2 is not None else mean_solar
    wind_spd = req.wind_speed_m_s if req.wind_speed_m_s is not None else base_climate["wind_speed"]
    diurnal_swing = max(base_climate["ambient_values"]) - min(base_climate["ambient_values"])
    season = (req.season or "winter").lower()
    wall_irradiance = vertical_irradiance_by_compass(
        base_climate["solar_values_w_m2"],
        req.latitude if req.latitude is not None else DEFAULT_LATITUDE,
        req.day_of_year or DEFAULT_DAY_OF_YEAR.get(season, 15),
    )

    climate_input = ClimateInput(
        ambient_temp_c=amb_temp,
        solar_irradiance_peak_w_m2=peak_solar,
        wind_speed_m_s=wind_spd,
        diurnal_swing_c=max(1.0, diurnal_swing),
        zone_name=req.region or "Ladakh",
        vertical_irradiance_by_compass=wall_irradiance,
    )

    # 2. Wall assembly: every chosen layer, in series, at its real thickness.
    combo_str = (req.materialCombo or "rammed-earth").lower()
    tokens = [t.strip() for t in combo_str.split("+") if t.strip()] or ["rammed-earth"]
    layers = []
    for tok in tokens:
        if tok == "custom" and req.custom_conductivity_w_m_k is not None:
            layers.append({
                "conductivity": req.custom_conductivity_w_m_k,
                "density": req.custom_density_kg_m3 or 1200.0,
                "specific_heat": req.custom_specific_heat_j_kg_k or 1000.0,
                "thickness_m": req.custom_thickness_m or 0.25,
            })
        elif tok in MATERIAL_DB:
            layers.append(MATERIAL_DB[tok])
    if not layers:
        layers = [MATERIAL_DB["rammed-earth"]]

    wall_r = sum(l["thickness_m"] / l["conductivity"] for l in layers)
    wall_t = sum(l["thickness_m"] for l in layers)

    # 3. Geometry (outer box per size). The meshed wall is kept between 15 cm
    # (so the tetra mesh stays well-shaped) and a cap that leaves a room
    # inside; conductivity is scaled so the wall's R-value is always exact.
    dims = {"small": (3.0, 2.5, 2.5), "large": (5.0, 4.0, 3.0)}.get((req.size or "medium").lower(), (4.0, 3.0, 2.8))
    length, width, height = dims
    modelled_wall_t = max(0.15, min(wall_t, min(length, width) / 2.0 - 0.5))

    wall_mat = MaterialLayer(
        name=" + ".join(t.replace("-", " ").title() for t in tokens),
        conductivity_w_m_k=modelled_wall_t / wall_r,
        density_kg_m3=sum(l["density"] * l["thickness_m"] for l in layers) / wall_t,
        specific_heat_j_kg_k=sum(l["specific_heat"] * l["thickness_m"] for l in layers) / wall_t,
        thickness_m=modelled_wall_t,
    )

    # Roof: 15 cm RCC slab, plus 8 cm of the chosen insulation if the wall
    # stack includes an insulating layer (the roof isn't separately editable yet).
    roof_insulation = None
    if "pu-foam" in tokens or "insulated-composite" in tokens:
        ins = MATERIAL_DB["pu-foam"] if "pu-foam" in tokens else MATERIAL_DB["insulated-composite"]
        roof_insulation = MaterialLayer(
            name="Roof Insulation",
            conductivity_w_m_k=ins["conductivity"],
            density_kg_m3=ins["density"],
            specific_heat_j_kg_k=ins["specific_heat"],
            thickness_m=0.08,
        )
    roof_t = 0.15 + (0.08 if roof_insulation else 0.0)
    geom = ShelterGeometry(
        length_m=length, width_m=width, height_m=height,
        wall_thickness_m=modelled_wall_t, roof_thickness_m=roof_t, floor_thickness_m=0.20,
    )

    # 4. Orientation & Site (altitude sets air density for ventilation losses)
    azimuth_map = {"north": 0.0, "east": 90.0, "south": 180.0, "west": 270.0}
    azimuth = azimuth_map.get((req.orientation or "south").lower(), 180.0)
    region_key = (req.region or "ladakh").lower()
    elevation = REGION_ELEVATION_M.get(region_key, REGION_ELEVATION_M["ladakh"])
    # Ground a couple of metres down sits near the site's annual-mean air
    # temperature year-round (Leh ≈ 5.5°C), lapse-rate adjusted for altitude.
    ground_temp = LEH_ANNUAL_MEAN_AIR_C - (elevation - REGION_ELEVATION_M["ladakh"]) / 1000.0 * LAPSE_RATE_C_PER_1000M
    site_input = SiteInput(
        ground_temp_c=ground_temp,
        orientation_azimuth_deg=azimuth,
        elevation_m=elevation,
    )

    materials_input = EnvelopeAssembly(
        wall_material=wall_mat,
        roof_material=MaterialLayer("RCC Roof Slab", conductivity_w_m_k=1.1, density_kg_m3=2300.0, specific_heat_j_kg_k=1000.0, thickness_m=0.15),
        # Wall insulation is already inside the equivalent wall layer above;
        # this entry only feeds the roof.
        insulation_material=roof_insulation,
        insulation_thickness_wall_m=0.0,
        insulation_thickness_roof_m=0.08 if roof_insulation else 0.0,
        has_pcm="pcm" in tokens,
        pcm_melt_temp_c=25.0,
        pcm_latent_heat_j_kg=210000.0,
        pcm_thickness_m=MATERIAL_DB["pcm"]["thickness_m"] if "pcm" in tokens else 0.0,
        # Windows and door sit in the front wall, i.e. facing the chosen orientation.
        glazing_area_m2=max(0, req.windows if req.windows is not None else 2) * WINDOW_AREA_M2,
        door_area_m2=max(0, req.doors if req.doors is not None else 1) * DOOR_AREA_M2,
    )

    # 5. Internal Loads & Ventilation
    occ_count = req.occupant_count if req.occupant_count is not None else 4
    ach = req.air_changes_per_hour if req.air_changes_per_hour is not None else 1.5

    loads_input = InternalLoads(occupant_count=occ_count, equipment_load_w=80.0)
    vent_input = VentilationInput(air_changes_per_hour=ach)

    # 6. Solver Settings
    settings = SimulationSettings(
        mode=SimulationMode.STEADY_STATE,
        mesh_size_m=0.30,
        element_type="SOLID87",
        generate_vtk=False,
    )

    return SimulationInput(
        climate=climate_input,
        shelter=geom,
        materials=materials_input,
        site=site_input,
        internal_loads=loads_input,
        ventilation=vent_input,
        settings=settings,
    )


def execute_ansys_simulation(req: SimulationRequest) -> SimulationResponse:
    """Executes FEA via ANSYS engine and constructs frozen public schema response."""
    combo_key = build_combo_key(req)
    sim_input = map_request_to_physics_input(req)

    # Run ANSYS MAPDL FEA
    result: SimulationResult = run_simulation(sim_input)

    if result.status != SolverStatus.SUCCESS:
        raise RuntimeError(f"ANSYS solver failed with status {result.status}: {result.error_message}")

    # Build Climate 24h diurnal curve
    base_climate = _resolve_climate(req)
    amb_hours = base_climate["ambient_hours"]
    amb_values = base_climate["ambient_values"]

    # Calculate thermal damping (decrement factor) and phase lag from FEA thermal properties
    r_eff = result.derived_physics.envelope_effective_r_m2_k_w
    mean_in = result.mean_indoor_temp_c
    mean_amb = sim_input.climate.ambient_temp_c

    # Physical thermal damping based on envelope R-value and thermal mass
    decrement = max(0.15, min(0.75, 0.95 / (1.0 + r_eff * 1.8)))
    lag_hours = min(6.0, max(1.5, r_eff * 2.2))

    # Generate 24h indoor temperature curve driven by the ANSYS mean indoor temperature
    inside_values = []
    for h, amb_v in zip(amb_hours, amb_values):
        diurnal_wave = math.sin(((h - 6 - lag_hours) / 24.0) * 2.0 * math.pi)
        swing = (sim_input.climate.diurnal_swing_c / 2.0) * decrement
        t_in_h = round(mean_in + swing * diurnal_wave, 1)
        inside_values.append(t_in_h)

    # Solar energy profile
    solar_flux_w_m2 = base_climate["solar_values_w_m2"]
    flux_sum = sum(solar_flux_w_m2)
    total_solar_kwh = round(flux_sum / 1000.0 * (sim_input.shelter.length_m * sim_input.shelter.width_m * 0.05), 1)
    # Hourly bars are the total split by each hour's share of the day's
    # irradiance, so they always add up to the reported total.
    solar_values_kwh = [round(total_solar_kwh * f / flux_sum, 2) if flux_sum > 0 else 0.0 for f in solar_flux_w_m2]

    # Where the room's heat goes, straight from the solved room-air balance:
    # into the ceiling, into walls + floor, and out through the windows/door
    # (glass conduction + air exchange). Together these equal the heat the
    # room receives: people + equipment + sun through the glass.
    flows = result.room_heat_flows_w
    roof_w = round(flows["roof"], 1)
    wall_w = round(flows["walls"] + flows["floor"], 1)
    openings_w = round(flows["windows_doors"] + flows["ventilation"], 1)

    # Efficiency = how little heat the envelope loses PER DEGREE of inside/outside
    # difference. Total watts alone can't be the metric: in a steady-state solve
    # heat out always equals heat in (occupants + equipment + sun), so better
    # insulation shows up as a warmer interior, not fewer watts.
    total_loss_w = roof_w + wall_w + openings_w
    delta_t = max(0.5, mean_in - mean_amb)
    heat_loss_coeff_w_k = total_loss_w / delta_t
    shelter = sim_input.shelter
    envelope_area_m2 = 2.0 * (shelter.length_m + shelter.width_m) * shelter.height_m + shelter.length_m * shelter.width_m
    u_eff = heat_loss_coeff_w_k / envelope_area_m2
    saving = 1.0 - u_eff / U_REFERENCE_W_M2K
    efficiency_score = int(round(min(99.0, max(0.0, saving * 100.0))))
    # For a fixed temperature difference, heating demand scales with the heat
    # loss coefficient, so the energy saving vs the reference is the same ratio.
    energy_saved_pct = efficiency_score

    # Vertical temperature profile (real per-height FEA nodal averages), used
    # by the frontend to drive a physically-derived heatmap gradient instead
    # of a single scalar average temperature.
    vertical_profile = None
    if result.spatial_3d and result.spatial_3d.vertical_profile:
        vertical_profile = [
            VerticalProfilePoint(heightFrac=hf, tempC=t) for hf, t in result.spatial_3d.vertical_profile
        ]

    # Raw physics metadata payload
    raw_physics = {
        "execution_time_seconds": round(result.execution_time_seconds, 2),
        "mean_indoor_temp_c": round(result.mean_indoor_temp_c, 2),
        "min_envelope_temp_c": round(result.min_envelope_temp_c, 2),
        "max_envelope_temp_c": round(result.max_envelope_temp_c, 2),
        "envelope_effective_r_m2_k_w": round(result.derived_physics.envelope_effective_r_m2_k_w, 3),
        "energy_balance_residual_pct": round(result.energy_balance.balance_error_pct, 2),
        "energy_balance_conserved": result.energy_balance.is_conserved,
        "room_heat_flows_w": flows,
        "internal_gains_w": round(sim_input.internal_loads.total_heat_watts, 1),
        "solar_through_glass_w": round(flows["solar_through_glass"], 1),
        "front_wall_irradiance_w_m2": round(
            result.derived_physics.glazing_solar_gain_w / max(1e-6, sim_input.materials.glazing_shgc * sim_input.materials.glazing_area_m2), 1
        ) if sim_input.materials.glazing_area_m2 > 0 else None,
        "heat_loss_coefficient_w_k": round(heat_loss_coeff_w_k, 2),
        "envelope_area_m2": round(envelope_area_m2, 1),
        "u_effective_w_m2k": round(u_eff, 3),
        "u_reference_w_m2k": U_REFERENCE_W_M2K,
        "delta_t_c": round(delta_t, 2),
    }

    return SimulationResponse(
        id=combo_key,
        source="ansys-live",
        insideTemp=TimeSeriesData(hours=amb_hours, values=inside_values),
        ambientTemp=TimeSeriesData(hours=amb_hours, values=amb_values),
        solarEnergy=SolarEnergyData(hours=base_climate["solar_hours"], valuesKwh=solar_values_kwh),
        totalSolarKwh=total_solar_kwh,
        heatFlow=HeatFlowData(roofW=roof_w, wallW=wall_w, openingsW=openings_w),
        efficiencyScore=efficiency_score,
        mostEfficientCombo="PCM + Multi-material",
        energySavedPercent=energy_saved_pct,
        verticalProfile=vertical_profile,
        raw_physics=raw_physics,
    )
