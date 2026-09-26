"""
Phase 7: Boundary Conditions Manager
====================================
Smart India Hackathon (SIH 2026) — Passive Thermal Shelter System

Applies thermal boundary conditions to the meshed solid envelope:
1. Outer roof & four outer wall faces: Robin convection to orientation-aware sol-air temperatures
2. Slab underside: soil resistance (ISO 13370-style) to the deep ground temperature
3. Inner surfaces (walls, ceiling, floor): Robin film convection to the room air temperature

Heat through each boundary is read back by integrating the Robin law over its
element faces (see surface_integration.py), using the plane definitions below.

The room air temperature itself is not a mesh unknown — physics_engine.py
solves the room's heat balance around these conditions.
"""

from typing import Dict, Tuple
from ansys.mapdl.core import Mapdl
from .schemas import DerivedPhysicsParameters, ShelterGeometry

EPS = 0.001

# Soil between the slab and the deep ground. For a slab of this footprint,
# ISO 13370 gives a total floor U ≈ 1.0 W/m²K; after the inside film (0.13)
# and a 20 cm concrete slab (0.18), that leaves R_soil ≈ 0.7 m²K/W.
H_GROUND_W_M2K = 1.0 / 0.7

EXTERIOR_FACES = ["roof", "front", "back", "left", "right"]


def boundary_planes(geom: ShelterGeometry) -> Dict[str, Tuple[str, float, object]]:
    """Every boundary as (axis, coordinate, bounds) for SurfaceIntegrator."""
    lx, ly, lz = geom.length_m, geom.width_m, geom.height_m
    tw, tr, tf = geom.wall_thickness_m, geom.roof_thickness_m, geom.floor_thickness_m
    room = {"X": (tw, lx - tw), "Y": (tw, ly - tw), "Z": (tf, lz - tr)}
    planes = {
        "roof": ("Z", lz, None),
        "front": ("Y", 0.0, None),
        "back": ("Y", ly, None),
        "left": ("X", 0.0, None),
        "right": ("X", lx, None),
        "ground": ("Z", 0.0, None),
    }
    for name, (axis, coord, _area) in interior_planes(geom).items():
        planes[name] = (axis, coord, {k: v for k, v in room.items() if k != axis})
    return planes


def interior_planes(geom: ShelterGeometry) -> Dict[str, Tuple[str, float, float]]:
    """Inner surfaces as (axis, coordinate, area_m2), keyed by name."""
    lx, ly, lz = geom.length_m, geom.width_m, geom.height_m
    tw, tr, tf = geom.wall_thickness_m, geom.roof_thickness_m, geom.floor_thickness_m
    lx_i, ly_i, lz_i = lx - 2 * tw, ly - 2 * tw, lz - tf - tr
    return {
        "wall_left": ("X", tw, ly_i * lz_i),
        "wall_right": ("X", lx - tw, ly_i * lz_i),
        "wall_front": ("Y", tw, lx_i * lz_i),
        "wall_back": ("Y", ly - tw, lx_i * lz_i),
        "floor": ("Z", tf, lx_i * ly_i),
        "ceiling": ("Z", lz - tr, lx_i * ly_i),
    }


def interior_component(name: str) -> str:
    return f"IN_{name.upper()}"


def select_interior_plane(mapdl: Mapdl, geom: ShelterGeometry, axis: str, coord: float) -> None:
    """Selects the nodes of one inner surface, bounded to the room's extent."""
    lx, ly, lz = geom.length_m, geom.width_m, geom.height_m
    tw, tr, tf = geom.wall_thickness_m, geom.roof_thickness_m, geom.floor_thickness_m
    bounds = {"X": (tw, lx - tw), "Y": (tw, ly - tw), "Z": (tf, lz - tr)}
    mapdl.nsel("S", "LOC", axis, coord - EPS, coord + EPS)
    for other in ("X", "Y", "Z"):
        if other != axis:
            lo, hi = bounds[other]
            mapdl.nsel("R", "LOC", other, lo - EPS, hi + EPS)


class BoundaryConditionsManager:
    """Applies Robin convection, sol-air and ground conditions in MAPDL."""

    @classmethod
    def apply_steady_state_bcs(cls, mapdl: Mapdl, geom: ShelterGeometry, derived: DerivedPhysicsParameters) -> None:
        lx, ly, lz = geom.length_m, geom.width_m, geom.height_m
        h_out = derived.h_outdoor_w_m2_k

        exterior = [
            ("Z", lz, derived.sol_air_roof_c),
            ("Y", 0.0, derived.sol_air_front_c),  # faces the chosen orientation
            ("Y", ly, derived.sol_air_back_c),
            ("X", 0.0, derived.sol_air_left_c),
            ("X", lx, derived.sol_air_right_c),
        ]
        for axis, coord, t_sol_air in exterior:
            mapdl.nsel("S", "LOC", axis, coord - EPS, coord + EPS)
            mapdl.sf("ALL", "CONV", h_out, t_sol_air)

        mapdl.nsel("S", "LOC", "Z", -EPS, EPS)
        mapdl.sf("ALL", "CONV", H_GROUND_W_M2K, derived.ground_boundary_temp_c)

        for name, (axis, coord, _area) in interior_planes(geom).items():
            select_interior_plane(mapdl, geom, axis, coord)
            mapdl.cm(interior_component(name), "NODE")

        mapdl.allsel()

    @classmethod
    def apply_room_air_film(cls, mapdl: Mapdl, geom: ShelterGeometry, h_in: float, t_air: float) -> None:
        """(Re)applies film convection from every inner surface to the room air at t_air."""
        for name in interior_planes(geom):
            mapdl.cmsel("S", interior_component(name))
            mapdl.sf("ALL", "CONV", h_in, t_air)
        mapdl.allsel()
