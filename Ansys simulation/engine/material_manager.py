"""
Phase 7: Material Manager
==========================
Smart India Hackathon (SIH 2026) — Passive Thermal Shelter System

Assigns thermal materials to the solid envelope volumes in ANSYS MAPDL:
1. Walls  — layered wall assembly as an equivalent conductor over its real thickness
2. Roof   — its own slab material (+ insulation), not the wall's
3. Floor  — foundation slab
4. Optional Bio-PCM enthalpy table on the walls

The room air is NOT meshed: it is treated as a single well-mixed air node
coupled to the inner surfaces by film convection (see physics_engine.py).
"""

from ansys.mapdl.core import Mapdl
from .schemas import EnvelopeAssembly, DerivedPhysicsParameters, ShelterGeometry


class MaterialManager:
    """Assigns thermal materials and applies properties to MAPDL volumes."""

    MAT_ID_WALL = 1
    MAT_ID_ROOF = 3
    MAT_ID_FLOOR = 4

    @classmethod
    def apply_materials(
        cls,
        mapdl: Mapdl,
        materials: EnvelopeAssembly,
        derived: DerivedPhysicsParameters,
        geom: ShelterGeometry,
    ) -> None:
        mapdl.prep7()

        # Walls
        mapdl.mp("KXX", cls.MAT_ID_WALL, derived.envelope_effective_k_w_m_k)
        mapdl.mp("DENS", cls.MAT_ID_WALL, materials.wall_material.density_kg_m3)
        mapdl.mp("C", cls.MAT_ID_WALL, materials.wall_material.specific_heat_j_kg_k)

        if materials.has_pcm:
            # Enthalpy curve for transient runs (ignored by the steady-state solve).
            t_m = materials.pcm_melt_temp_c
            t_s, t_l = t_m - 1.0, t_m + 1.0
            rho_pcm, cp_pcm = 860.0, 2000.0
            h_s = rho_pcm * cp_pcm * t_s
            h_l = h_s + materials.pcm_latent_heat_j_kg * rho_pcm + rho_pcm * cp_pcm * (t_l - t_s)
            mapdl.mptemp(1, 0.0, t_s, t_l, 60.0)
            mapdl.mpdata("ENTH", cls.MAT_ID_WALL, 1, 0.0, h_s, h_l, h_l + rho_pcm * cp_pcm * (60.0 - t_l))

        # Roof
        mapdl.mp("KXX", cls.MAT_ID_ROOF, derived.roof_effective_k_w_m_k)
        mapdl.mp("DENS", cls.MAT_ID_ROOF, materials.roof_material.density_kg_m3)
        mapdl.mp("C", cls.MAT_ID_ROOF, materials.roof_material.specific_heat_j_kg_k)

        # Floor slab
        mapdl.mp("KXX", cls.MAT_ID_FLOOR, derived.floor_k_w_m_k)
        mapdl.mp("DENS", cls.MAT_ID_FLOOR, materials.roof_material.density_kg_m3)
        mapdl.mp("C", cls.MAT_ID_FLOOR, materials.roof_material.specific_heat_j_kg_k)

        # Volume attribution by centroid height: everything solid starts as
        # wall, then the roof slab (top) and floor slab (bottom) are re-tagged.
        lz, tr, tf = geom.height_m, geom.roof_thickness_m, geom.floor_thickness_m
        mapdl.cmsel("S", "SOLID_ENVELOPE")
        mapdl.vatt(mat=cls.MAT_ID_WALL, type_=1)

        mapdl.cmsel("S", "SOLID_ENVELOPE")
        mapdl.vsel("R", "LOC", "Z", lz - tr, lz)
        mapdl.vatt(mat=cls.MAT_ID_ROOF, type_=1)

        mapdl.cmsel("S", "SOLID_ENVELOPE")
        mapdl.vsel("R", "LOC", "Z", 0.0, tf)
        mapdl.vatt(mat=cls.MAT_ID_FLOOR, type_=1)

        mapdl.vsel("ALL")
