import ShelterViewport from './ShelterViewport';
import SimulationProgressBar from './SimulationProgressBar';
import { IconCube, IconAlert } from '../common/Icons';
import { useSimulation } from '../../context/SimulationContext';

export default function DesignView({ onViewResults }) {
  const { result, isRunning, hasPendingChanges } = useSimulation();

  return (
    <div className="flex-1 min-w-0 h-full p-3 flex flex-col">
      <section className="flex-1 min-h-0 flex flex-col bg-panel border border-panel-border rounded-xl shadow-panel overflow-hidden">
        <header className="flex items-center justify-between px-4 py-2.5 border-b border-panel-border">
          <h2 className="panel-label inline-flex items-center gap-1.5">
            <IconCube className="w-3.5 h-3.5 text-accent-blue" />
            3D Shelter Model
          </h2>
          <span className="text-[10px] text-slate-500">Drag to orbit · scroll to zoom</span>
        </header>

        <div className="relative flex-1 min-h-0">
          <ShelterViewport />

          {isRunning && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/45 backdrop-blur-[1px]">
              <div className="w-8 h-8 rounded-full border-2 border-accent-teal/30 border-t-accent-teal animate-spin" />
              <div className="text-sm text-slate-100 font-medium">Running ANSYS simulation…</div>
              <div className="text-[11px] text-slate-400">A real finite-element solve takes 10–20 seconds</div>
            </div>
          )}

          {!isRunning && hasPendingChanges && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 text-[11px] text-accent-orange bg-black/60 border border-accent-orange/30 rounded-full px-3 py-1.5 backdrop-blur-sm">
              <IconAlert className="w-3 h-3" />
              Model updated — run the simulation to get new results
            </div>
          )}

          {!isRunning && result && !hasPendingChanges && (
            <button
              onClick={onViewResults}
              className="absolute bottom-4 right-4 text-xs font-semibold text-white bg-accent-teal/90 hover:bg-accent-teal px-4 py-2 rounded-lg shadow-lg shadow-accent-teal/20 transition-colors"
            >
              View full results →
            </button>
          )}
        </div>

        <div className="px-4 py-3 border-t border-panel-border">
          <SimulationProgressBar />
        </div>
      </section>
    </div>
  );
}
