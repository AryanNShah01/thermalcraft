"""
Phase 7: Boundary Surface Integration
=====================================
Smart India Hackathon (SIH 2026) — Passive Thermal Shelter System

Exact heat flow through a convection (Robin) boundary is
    Q = h · ∫ (T − T∞) dA
so it only needs the surface integral of temperature over that boundary's
element faces. For 10-node quadratic tetrahedra (SOLID87) the exterior faces
are 6-node quadratic triangles, whose shape functions integrate to zero at the
corners and A/3 at each mid-side node — so ∫T dA = A/3 · Σ T_midside, exactly
for the FE temperature field. (Nodal heat sums such as FSUM cannot be used on
convection boundaries: there the element heat flows balance the applied
surface load and sum to ~0.)
"""

from typing import Dict, Optional, Tuple
import numpy as np
import pyvista as pv
from ansys.mapdl.core import Mapdl

EPS = 1e-4
AXIS_INDEX = {"X": 0, "Y": 1, "Z": 2}

# VTK quadratic-tetra local numbering: corners 0-3, mid-sides 4:(0,1) 5:(1,2)
# 6:(0,2) 7:(0,3) 8:(1,3) 9:(2,3). Each face: (corner, corner, corner, mid, mid, mid).
_QUAD_TET_FACES = [(0, 1, 2, 4, 5, 6), (0, 1, 3, 4, 8, 7), (1, 2, 3, 5, 9, 8), (0, 2, 3, 6, 9, 7)]
_LIN_TET_FACES = [(0, 1, 2), (0, 1, 3), (1, 2, 3), (0, 2, 3)]

# plane spec: (axis, coordinate, bounds) where bounds maps the other axes to (lo, hi) or is None
PlaneSpec = Tuple[str, float, Optional[Dict[str, Tuple[float, float]]]]


class SurfaceIntegrator:
    """Precomputes the element faces lying on each named boundary plane."""

    def __init__(self, mapdl: Mapdl, planes: Dict[str, PlaneSpec]):
        grid = mapdl.mesh.grid
        self._point_node_nums = np.asarray(grid.point_data["ansys_node_num"])
        pts = grid.points
        cells = grid.cells_dict

        # PyMAPDL's grid.cells_dict keys are not reliable VTK cell-type IDs for
        # this mesh (SOLID87's 10-node quadratic tets come back keyed "10",
        # which is normally VTK_TETRA/linear) — key off the actual connectivity
        # width instead, or mid-side nodes get silently dropped and every
        # boundary integral is biased, which is exactly what broke the First
        # Law check (see engine/result_extractor.py).
        candidates = [conn for conn in cells.values() if conn.ndim == 2 and conn.shape[1] in (4, 10)]
        if not candidates:
            raise RuntimeError(f"Unsupported mesh cell types for surface integration: {list(cells)}")
        conn = max(candidates, key=lambda c: c.shape[1])  # prefer the quadratic (10-node) connectivity if present
        quadratic = conn.shape[1] == 10
        face_defs = _QUAD_TET_FACES if quadratic else _LIN_TET_FACES

        self.planes: Dict[str, Tuple[np.ndarray, np.ndarray]] = {}
        for name, (axis, coord, bounds) in planes.items():
            a = AXIS_INDEX[axis]
            areas, weight_idx = [], []
            for fd in face_defs:
                corners = conn[:, list(fd[:3])]                    # (n_cells, 3)
                on_plane = np.all(np.abs(pts[corners][:, :, a] - coord) < EPS, axis=1)
                if bounds:
                    centroid = pts[corners].mean(axis=1)
                    for other, (lo, hi) in bounds.items():
                        b = AXIS_INDEX[other]
                        on_plane &= (centroid[:, b] > lo - EPS) & (centroid[:, b] < hi + EPS)
                if not np.any(on_plane):
                    continue
                c = pts[corners[on_plane]]
                area = 0.5 * np.linalg.norm(np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]), axis=1)
                areas.append(area)
                weight_idx.append(conn[on_plane][:, list(fd[3:])] if quadratic else corners[on_plane])
            if not areas:
                raise RuntimeError(f"No mesh faces found on boundary '{name}'.")
            self.planes[name] = (np.concatenate(areas), np.concatenate(weight_idx))

    def point_temperatures(self, mapdl: Mapdl) -> np.ndarray:
        """Current nodal temperatures, ordered like the grid's points (call in /POST1)."""
        mapdl.allsel()
        temps = np.asarray(mapdl.post_processing.nodal_temperature(), dtype=float)
        nnum = np.asarray(mapdl.mesh.nnum)
        return temps[np.searchsorted(nnum, self._point_node_nums)]

    def area(self, name: str) -> float:
        return float(self.planes[name][0].sum())

    def temperature_integral(self, name: str, point_temps: np.ndarray) -> float:
        """∫ T dA over the named boundary [°C·m²]."""
        areas, idx = self.planes[name]
        return float(np.sum(areas * point_temps[idx].mean(axis=1)))

    def heat_out(self, name: str, point_temps: np.ndarray, h: float, t_fluid: float) -> float:
        """Heat leaving the solid through a Robin boundary: h·(∫T dA − T∞·A) [W]."""
        return h * (self.temperature_integral(name, point_temps) - t_fluid * self.area(name))
