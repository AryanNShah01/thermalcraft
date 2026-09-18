import { useSimulation } from '../../context/SimulationContext';

export default function SimulationProgressBar() {
  const { isRunning, progress, result } = useSimulation();
  const pct = isRunning ? progress : result ? 100 : 0;

  return (
    <div className="px-1">
      <div className="flex items-center justify-between text-[10px] text-slate-500 mb-1">
        <span>Simulation Progress</span>
        <span>{isRunning ? `${Math.round(progress)}%` : result ? 'Up to date' : '—'}</span>
      </div>
      <div className="h-1.5 rounded-full bg-[#0d1224] overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-accent-blue to-accent-teal transition-all duration-200"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
