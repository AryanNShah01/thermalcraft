import { Select } from '../common/Field';
import { useSimulation } from '../../context/SimulationContext';

const VENTILATION_LEVELS = [
  { value: 'low', label: 'Low — sealed up tight' },
  { value: 'medium', label: 'Medium — normal airflow' },
  { value: 'high', label: 'High — lots of fresh air' },
];

function Stepper({ label, hint, value, onChange, min = 0, max = 8 }) {
  return (
    <div className="bg-[#0d1224] border border-panel-border rounded px-2.5 py-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-slate-300 font-medium">{label}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChange(Math.max(min, value - 1))}
            className="w-6 h-6 flex items-center justify-center rounded border border-panel-border text-slate-400 hover:text-slate-200 hover:border-slate-500"
          >
            −
          </button>
          <span className="text-sm text-slate-100 font-semibold tabular-nums w-4 text-center">{value}</span>
          <button
            type="button"
            onClick={() => onChange(Math.min(max, value + 1))}
            className="w-6 h-6 flex items-center justify-center rounded border border-panel-border text-slate-400 hover:text-slate-200 hover:border-slate-500"
          >
            +
          </button>
        </div>
      </div>
      <p className="text-[9px] text-slate-500 mt-1">{hint}</p>
    </div>
  );
}

export default function OpeningsSection() {
  const { doors, setDoors, windows, setWindows, ventilation, setVentilation } = useSimulation();

  return (
    <div>
      <p className="text-[11px] text-slate-500 mb-3">
        More doors and windows mean more heat escapes — but you still need them. Balance comfort vs. warmth.
      </p>
      <div className="space-y-2 mb-3">
        <Stepper label="Doors" hint="Each door adds a small draft" value={doors} onChange={setDoors} min={0} max={4} />
        <Stepper label="Windows" hint="More light, more heat loss" value={windows} onChange={setWindows} min={0} max={10} />
      </div>
      <div>
        <div className="text-[11px] text-slate-500 mb-1.5">Ventilation</div>
        <Select value={ventilation} onChange={setVentilation} options={VENTILATION_LEVELS} />
      </div>
    </div>
  );
}
