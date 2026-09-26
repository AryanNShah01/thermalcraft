"""
Phase 7: ANSYS Physics Simulation Engine
========================================
Smart India Hackathon (SIH 2026) — Passive Thermal Shelter System

Unified facade and entrypoint for the complete Phase 7 Physics Engine:
    run_simulation(input_data: SimulationInput) -> SimulationResult

Coordinates:
    Input Validation
          ↓
    Physics Preprocessing (Sol-Air, Convection, Heat Generation)
          ↓
    ANSYS MAPDL Model Construction (SOLID87 7-Block Conformal Geometry)
          ↓
    Material Assignment & Finite Element Meshing
          ↓
    Thermal Boundary Conditions (Robin Convection, Sol-Air, Internal Load, Ground)
          ↓
    FEA Solution Execution (/SOLU)
          ↓
    Vectorized Result Extraction & 3D Spatial Field Assembly
          ↓
    First Law of Thermodynamics Energy Balance Auditing
          ↓
    Structured SimulationResult Return
"""

import time
from typing import Dict, Optional
from ansys.mapdl.core import Mapdl
from .schemas import (
    SimulationInput,
    SimulationResult,
    SolverStatus,
    DerivedPhysicsParameters,
    EnergyBalanceResult
)
from .physics_preprocessor import PhysicsPreprocessor
from .ansys_session import AnsysSessionManager
from .geometry_engine import GeometryEngine
from .material_manager import MaterialManager
from .boundary_conditions import BoundaryConditionsManager, boundary_planes, interior_planes
from .surface_integration import SurfaceIntegrator
from .solver_pipeline import SolverPipeline
from .result_extractor import ResultExtractor


class SimulationEngine:
    """Master ANSYS thermal physics execution engine."""

    @classmethod
    def execute(
        cls,
        sim_input: SimulationInput,
        existing_mapdl: Optional[Mapdl] = None,
        vtk_output_path: Optional[str] = None
    ) -> SimulationResult:
        """Executes full end-to-end thermal FEA simulation and returns structured physical results."""
        t_start = time.perf_counter()
        warnings = []

        # 1. Step 1: Input Validation
        is_valid, validation_errors = sim_input.validate_all()
        if not is_valid:
            return SimulationResult(
                status=SolverStatus.VALIDATION_ERROR,
                execution_time_seconds=time.perf_counter() - t_start,
                min_envelope_temp_c=0.0,
                max_envelope_temp_c=0.0,
                mean_indoor_temp_c=0.0,
                derived_physics=PhysicsPreprocessor.process(sim_input),
                surfaces={},
                energy_balance=EnergyBalanceResult(0, 0, 0, 0, 0, 0, False),
                error_message="; ".join(validation_errors)
            )

        # 2. Step 2: Physics Preprocessing
        derived = PhysicsPreprocessor.process(sim_input)

        # 3. Step 3: ANSYS Execution Pipeline
        try:
            with AnsysSessionManager.get_session(
                existing_mapdl=existing_mapdl,
                loglevel=sim_input.settings.log_level
            ) as mapdl:

                geom = sim_input.shelter

                # Geometry Construction (SOLID87 7-Block Conformal Geometry)
                GeometryEngine.build_shelter_geometry(mapdl, geom)

                # Thermal Material Attribution (walls / roof / floor)
                MaterialManager.apply_materials(mapdl, sim_input.materials, derived, geom)

                # Finite Element Meshing (solid envelope only)
                SolverPipeline.setup_elements_and_mesh(mapdl, sim_input.settings)

                # Exterior sol-air convection + ground
                BoundaryConditionsManager.apply_steady_state_bcs(mapdl, geom, derived)

                # Room air: a single well-mixed node. Its steady-state balance is
                #   gains (people + equipment + sun through glass)
                #     = conduction into inner surfaces + (C_vent + UA_openings)·(T_air − T_amb)
                # Conduction is linear, so the residual is linear in T_air: two
                # trial solves give the exact root, a third produces the final field.
                h_in = derived.h_indoor_w_m2_k
                c_vent = derived.ventilation_heat_removal_w_per_k
                ua_open = derived.opening_conductance_w_per_k
                q_int = sim_input.internal_loads.total_heat_watts
                q_sun_glass = derived.glazing_solar_gain_w
                t_amb = sim_input.climate.ambient_temp_c
                integrator = SurfaceIntegrator(mapdl, boundary_planes(geom))
                inner_names = list(interior_planes(geom))

                def solve_room_at(t_air: float) -> Dict[str, float]:
                    """Solves the envelope for a given room air temperature and returns
                    the exact heat flowing from the room into each inner surface [W]."""
                    mapdl.prep7()
                    BoundaryConditionsManager.apply_room_air_film(mapdl, geom, h_in, t_air)
                    if SolverPipeline.solve(mapdl, sim_input.settings) != SolverStatus.SUCCESS:
                        raise RuntimeError("ANSYS solver failed to converge.")
                    mapdl.post1()
                    mapdl.set("LAST")
                    temps = integrator.point_temperatures(mapdl)
                    # heat_out is heat leaving the solid; into the solid from the room is its negative.
                    return {n: -integrator.heat_out(n, temps, h_in, t_air) for n in inner_names}

                def balance(t_air: float, per_plane: Dict[str, float]) -> float:
                    return q_int + q_sun_glass - sum(per_plane.values()) - (c_vent + ua_open) * (t_air - t_amb)

                t1, t2 = t_amb + 5.0, t_amb + 25.0
                f1 = balance(t1, solve_room_at(t1))
                f2 = balance(t2, solve_room_at(t2))
                t_air = t1 - f1 * (t2 - t1) / (f2 - f1)
                per_plane = solve_room_at(t_air)
                room_flows = {
                    "roof": round(per_plane["ceiling"], 2),
                    "walls": round(sum(v for k, v in per_plane.items() if k.startswith("wall_")), 2),
                    "floor": round(per_plane["floor"], 2),
                    "windows_doors": round(ua_open * (t_air - t_amb), 2),
                    "ventilation": round(c_vent * (t_air - t_amb), 2),
                    "solar_through_glass": round(q_sun_glass, 2),
                }
                closure = balance(t_air, per_plane)
                if abs(closure) > 0.02 * max(q_int, 1.0):
                    warnings.append(f"Room air balance closed to within {closure:.1f} W.")

                # Result Extraction & Energy Balance Auditing
                min_t, max_t, surfaces, energy_bal, spatial_3d = ResultExtractor.extract_steady_state_results(
                    mapdl=mapdl,
                    geom=geom,
                    derived=derived,
                    integrator=integrator,
                    room_heat_flows_w=room_flows,
                    internal_gains_w=q_int,
                    vtk_output_path=vtk_output_path,
                )
                indoor_t = t_air

                if not energy_bal.is_conserved:
                    warnings.append(
                        f"First Law energy balance residual ({energy_bal.balance_error_pct:.2f}%) exceeds 5% numerical tolerance."
                    )

                t_exec = time.perf_counter() - t_start

                return SimulationResult(
                    status=SolverStatus.SUCCESS,
                    execution_time_seconds=round(t_exec, 3),
                    min_envelope_temp_c=round(min_t, 2),
                    max_envelope_temp_c=round(max_t, 2),
                    mean_indoor_temp_c=round(indoor_t, 2),
                    derived_physics=derived,
                    surfaces=surfaces,
                    energy_balance=energy_bal,
                    spatial_3d=spatial_3d,
                    warnings=warnings,
                    room_heat_flows_w=room_flows,
                )

        except Exception as e:
            return SimulationResult(
                status=SolverStatus.CONVERGENCE_ERROR,
                execution_time_seconds=time.perf_counter() - t_start,
                min_envelope_temp_c=0.0,
                max_envelope_temp_c=0.0,
                mean_indoor_temp_c=0.0,
                derived_physics=derived,
                surfaces={},
                energy_balance=EnergyBalanceResult(0, 0, 0, 0, 0, 0, False),
                error_message=str(e)
            )


def run_simulation(
    input_data: SimulationInput,
    existing_mapdl: Optional[Mapdl] = None,
    vtk_output_path: Optional[str] = None
) -> SimulationResult:
    """Convenience public API function to execute a Phase 7 simulation."""
    return SimulationEngine.execute(
        sim_input=input_data,
        existing_mapdl=existing_mapdl,
        vtk_output_path=vtk_output_path
    )
