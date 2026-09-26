"""
Phase 7: Physics Preprocessor
==============================
Smart India Hackathon (SIH 2026) — Passive Thermal Shelter System

Converts high-level validated user/dashboard parameters into physically rigorous
quantities and boundary conditions required by ANSYS MAPDL FEA:
1. Convection film coefficients (McAdams wind correlation)
2. Orientation-aware Sol-Air temperatures for each exterior face
3. Usable room geometry & internal heat gains
4. Layered wall / roof equivalent thermal conductivity over the modelled thickness
5. Convective ventilation exchange capacity (altitude-corrected air density)
"""

import math
from .schemas import SimulationInput, DerivedPhysicsParameters


# Fraction of the (24h-mean) horizontal irradiance reaching a vertical wall
# facing each compass direction, northern hemisphere. Intermediate headings
# are interpolated, so rotating the shelter smoothly moves the sun around.
_CARDINAL_SOLAR_FRACTION = {0.0: 0.15, 90.0: 0.25, 180.0: 0.50, 270.0: 0.40, 360.0: 0.15}


def _interpolate_compass(table: dict, compass_deg: float) -> float:
    """Linear interpolation in a {heading: value} table that wraps at 360°."""
    pts = sorted((float(k) % 360.0, float(v)) for k, v in table.items())
    pts.append((pts[0][0] + 360.0, pts[0][1]))
    a = compass_deg % 360.0
    if a < pts[0][0]:
        a += 360.0
    for (lo, vlo), (hi, vhi) in zip(pts, pts[1:]):
        if lo <= a <= hi:
            t = (a - lo) / (hi - lo) if hi > lo else 0.0
            return vlo * (1 - t) + vhi * t
    return pts[0][1]


def _wall_irradiance(climate, compass_deg: float) -> float:
    """24h-mean irradiance on a vertical wall facing compass_deg [W/m²]."""
    if climate.vertical_irradiance_by_compass:
        return _interpolate_compass(climate.vertical_irradiance_by_compass, compass_deg)
    return _interpolate_compass(_CARDINAL_SOLAR_FRACTION, compass_deg) * climate.solar_irradiance_peak_w_m2


class PhysicsPreprocessor:
    """Deterministic converter from high-level input schema to ANSYS physics parameters."""

    AIR_DENSITY_SEA_LEVEL_KG_M3 = 1.204  # at 20°C
    AIR_SCALE_HEIGHT_M = 8434.0          # isothermal barometric scale height
    AIR_SPECIFIC_HEAT_J_KG_K = 1005.0

    @classmethod
    def process(cls, sim_input: SimulationInput) -> DerivedPhysicsParameters:
        """Derives all required ANSYS physics parameters from the input contract."""
        climate = sim_input.climate
        shelter = sim_input.shelter
        materials = sim_input.materials
        site = sim_input.site
        loads = sim_input.internal_loads
        vent = sim_input.ventilation

        # 1. External convection film coefficient (McAdams): h = 5.7 + 3.8·v
        h_outdoor = max(10.0, 5.7 + 3.8 * climate.wind_speed_m_s)

        # 2. Internal natural-convection film coefficient (ASHRAE / CIBSE)
        h_indoor = 7.7

        # 3. Orientation-aware irradiance. The front face (Y=0) points along the
        # site azimuth; going clockwise seen from above, the right face (X=lx)
        # points 90° anticlockwise of it, the back 180°, the left +90°.
        az = site.orientation_azimuth_deg
        face_compass = {
            "front": az % 360.0,
            "right": (az - 90.0) % 360.0,
            "back": (az + 180.0) % 360.0,
            "left": (az + 90.0) % 360.0,
        }
        i_ref = climate.solar_irradiance_peak_w_m2  # 24h-mean GHI in steady-state runs
        t_amb = climate.ambient_temp_c
        alpha_roof = materials.roof_solar_absorptivity
        alpha_wall = materials.wall_solar_absorptivity

        # 4. Sol-air temperatures: T_sa = T_amb + α·I / h_out
        sol_air_roof = t_amb + alpha_roof * i_ref / h_outdoor
        face_irradiance = {face: _wall_irradiance(climate, compass) for face, compass in face_compass.items()}
        sol_air = {face: t_amb + alpha_wall * irr / h_outdoor for face, irr in face_irradiance.items()}

        # Windows & door sit in the front wall: sun through the glass heats the
        # room directly; glass and door conduct heat far faster than the wall.
        glazing_gain = materials.glazing_shgc * materials.glazing_area_m2 * face_irradiance["front"]
        opening_ua = materials.glazing_u_w_m2k * materials.glazing_area_m2 + materials.door_u_w_m2k * materials.door_area_m2

        # 5. Foundation boundary temperature
        ground_temp = site.ground_temp_c

        # 6. Room geometry
        lx, ly, lz = shelter.length_m, shelter.width_m, shelter.height_m
        tw = shelter.wall_thickness_m
        tr = shelter.roof_thickness_m
        tf = shelter.floor_thickness_m
        room_vol = max(0.1, lx - 2.0 * tw) * max(0.1, ly - 2.0 * tw) * max(0.1, lz - tf - tr)

        # 7. Internal gains (applied to the well-mixed room air, not the mesh)
        q_internal_watts = loads.total_heat_watts
        q_vol = q_internal_watts / room_vol if room_vol > 0.0 else 0.0

        # 8. Wall: layers in series over exactly the modelled thickness tw, so the
        # meshed block reproduces the true R-value: k_eq = tw / ΣR.
        d_ins_wall = materials.insulation_thickness_wall_m if materials.insulation_material else 0.0
        r_wall = max(0.01, tw - d_ins_wall) / materials.wall_material.conductivity_w_m_k
        if d_ins_wall > 0.0:
            r_wall += d_ins_wall / materials.insulation_material.conductivity_w_m_k
        k_wall = tw / r_wall

        # Roof: its own slab material (not the wall's), plus any roof insulation.
        d_ins_roof = materials.insulation_thickness_roof_m if materials.insulation_material else 0.0
        r_roof = max(0.01, tr - d_ins_roof) / materials.roof_material.conductivity_w_m_k
        if d_ins_roof > 0.0:
            r_roof += d_ins_roof / materials.insulation_material.conductivity_w_m_k
        k_roof = tr / r_roof

        # 9. Ventilation heat removal C = ρ·cp·(ACH·V/3600), with air density
        # reduced for altitude (~0.86 kg/m³ at Leh vs 1.20 at sea level).
        rho_air = cls.AIR_DENSITY_SEA_LEVEL_KG_M3 * math.exp(-max(0.0, site.elevation_m) / cls.AIR_SCALE_HEIGHT_M)
        c_vent = rho_air * cls.AIR_SPECIFIC_HEAT_J_KG_K * (vent.air_changes_per_hour * room_vol / 3600.0)

        return DerivedPhysicsParameters(
            h_outdoor_w_m2_k=round(h_outdoor, 4),
            h_indoor_w_m2_k=round(h_indoor, 4),
            sol_air_roof_c=round(sol_air_roof, 3),
            sol_air_front_c=round(sol_air["front"], 3),
            sol_air_back_c=round(sol_air["back"], 3),
            sol_air_left_c=round(sol_air["left"], 3),
            sol_air_right_c=round(sol_air["right"], 3),
            face_compass_deg=face_compass,
            ground_boundary_temp_c=round(ground_temp, 3),
            room_air_volume_m3=round(room_vol, 3),
            volumetric_heat_gen_w_m3=round(q_vol, 4),
            envelope_effective_k_w_m_k=round(k_wall, 4),
            envelope_effective_r_m2_k_w=round(r_wall, 4),
            roof_effective_k_w_m_k=round(k_roof, 4),
            roof_effective_r_m2_k_w=round(r_roof, 4),
            floor_k_w_m_k=round(materials.roof_material.conductivity_w_m_k, 4),
            ventilation_heat_removal_w_per_k=round(c_vent, 4),
            opening_conductance_w_per_k=round(opening_ua, 4),
            glazing_solar_gain_w=round(glazing_gain, 2),
        )
