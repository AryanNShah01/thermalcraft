"""
Phase 7: Result Extractor & Energy Balance Auditor
==================================================
Smart India Hackathon (SIH 2026) — Passive Thermal Shelter System

Extracts physical results from the solved envelope:
1. Envelope nodal temperatures (min, max, vertical profile)
2. Heat through each outer face and the ground, by integrating the Robin law
   over that boundary's element faces (surface_integration.py)
3. First Law audit of the envelope: heat conducted in from the room
   = heat leaving through the outer faces + ground
"""

from typing import Dict, List, Tuple, Optional
import numpy as np
from ansys.mapdl.core import Mapdl
from .boundary_conditions import EXTERIOR_FACES, H_GROUND_W_M2K
from .surface_integration import SurfaceIntegrator
from .schemas import (
    ShelterGeometry,
    SurfaceHeatRate,
    EnergyBalanceResult,
    SpatialField3D,
    DerivedPhysicsParameters,
)

_COMPASS_NAMES = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]


def compass_name(deg: float) -> str:
    return _COMPASS_NAMES[int(((deg % 360.0) + 22.5) // 45.0) % 8]


class ResultExtractor:
    """Extracts simulation results and performs energy balance auditing."""

    @classmethod
    def extract_steady_state_results(
        cls,
        mapdl: Mapdl,
        geom: ShelterGeometry,
        derived: DerivedPhysicsParameters,
        integrator: SurfaceIntegrator,
        room_heat_flows_w: Dict[str, float],
        internal_gains_w: float,
        vtk_output_path: Optional[str] = None,
    ) -> Tuple[float, float, Dict[str, SurfaceHeatRate], EnergyBalanceResult, SpatialField3D]:
        mapdl.post1()
        mapdl.set("LAST")
        mapdl.allsel()

        nodal_temps = np.asarray(mapdl.post_processing.nodal_temperature(), dtype=float)
        min_temp, max_temp = float(np.min(nodal_temps)), float(np.max(nodal_temps))

        lz = geom.height_m
        c = derived.face_compass_deg
        h_out = derived.h_outdoor_w_m2_k
        t_fluid = {
            "roof": derived.sol_air_roof_c,
            "front": derived.sol_air_front_c,
            "back": derived.sol_air_back_c,
            "left": derived.sol_air_left_c,
            "right": derived.sol_air_right_c,
        }
        labels = {"roof": "Roof", "ground": "Ground (through soil)"}
        for face in ("front", "back", "left", "right"):
            labels[face] = f"{face.capitalize()} wall (faces {compass_name(c[face])})"

        point_temps = integrator.point_temperatures(mapdl)

        # q_out > 0 means heat leaving the envelope through that boundary.
        surfaces: Dict[str, SurfaceHeatRate] = {}
        gross = 0.0
        outer_out = 0.0
        for face in EXTERIOR_FACES + ["ground"]:
            if face == "ground":
                q_out = integrator.heat_out("ground", point_temps, H_GROUND_W_M2K, derived.ground_boundary_temp_c)
            else:
                q_out = integrator.heat_out(face, point_temps, h_out, t_fluid[face])
            area = integrator.area(face)
            surfaces[labels[face]] = SurfaceHeatRate(labels[face], area, q_out / area, -q_out, q_out < 0)
            gross += abs(q_out)
            outer_out += q_out

        room_in = sum(room_heat_flows_w.get(k, 0.0) for k in ("roof", "walls", "floor"))
        residual = abs(room_in - outer_out)
        # Relative to the typical magnitude of heat crossing the envelope.
        reference = max(gross / 2.0, abs(room_in), 1.0)
        error_pct = residual / reference * 100.0

        energy_bal = EnergyBalanceResult(
            total_heat_in_watts=round(room_in, 2),
            internal_generation_watts=round(internal_gains_w, 2),
            total_energy_input_watts=round(room_in, 2),
            total_heat_out_watts=round(outer_out, 2),
            residual_watts=round(residual, 2),
            balance_error_pct=round(error_pct, 2),
            is_conserved=error_pct <= 5.0,
        )

        grid = mapdl.mesh.grid
        if grid is not None and vtk_output_path and grid.n_points == nodal_temps.size:
            grid.point_data["Temperature"] = nodal_temps
            grid.save(vtk_output_path)

        spatial = SpatialField3D(
            nodal_temperatures=nodal_temps,
            heat_flux_x=np.array([]),
            heat_flux_y=np.array([]),
            heat_flux_z=np.array([]),
            heat_flux_mag=np.array([]),
            peak_flux_mag=0.0,
            mean_flux_mag=0.0,
            node_count=int(mapdl.mesh.n_node),
            element_count=int(mapdl.mesh.n_elem),
            vtk_file_path=vtk_output_path,
            vertical_profile=cls._compute_vertical_profile(grid, nodal_temps, lz),
        )
        return min_temp, max_temp, surfaces, energy_bal, spatial

    @staticmethod
    def _compute_vertical_profile(grid, nodal_temps: np.ndarray, height_m: float, n_bands: int = 10) -> List[Tuple[float, float]]:
        """Mean envelope temperature per normalized height band (0=floor, 1=roof).

        Height-normalized so it can drive a heatmap on any frontend shelter shape,
        independent of the FEA mesh's own (always-rectangular) geometry.
        """
        if grid is None or grid.n_points == 0 or height_m <= 0 or grid.n_points != nodal_temps.size:
            return []
        height_frac = np.clip(grid.points[:, 2] / height_m, 0.0, 1.0)
        edges = np.linspace(0.0, 1.0, n_bands + 1)
        profile = []
        for i in range(n_bands):
            lo, hi = edges[i], edges[i + 1]
            mask = (height_frac >= lo) & (height_frac <= hi if i == n_bands - 1 else height_frac < hi)
            if np.any(mask):
                profile.append((round(float((lo + hi) / 2), 3), round(float(np.mean(nodal_temps[mask])), 2)))
        return profile
