import { Select } from '../common/Field';
import { IconHome, IconDome, IconVault } from '../common/Icons';
import { useSimulation } from '../../context/SimulationContext';

const SHAPES = [
  { value: 'rectangular', label: 'House', Icon: IconHome, hint: 'Classic gabled roof — simple, familiar layout' },
  { value: 'dome', label: 'Dome', Icon: IconDome, hint: 'Traditional Ladakhi dome — great heat retention' },
  { value: 'vault', label: 'Vault', Icon: IconVault, hint: 'Glass-fronted lean-to — best direct sun capture' },
];

const SIZES = [
  { value: 'small', label: 'Small', dims: '5×4×2.5m', hint: '1–2 people' },
  { value: 'medium', label: 'Medium', dims: '8×5×3m', hint: '3–5 people' },
  { value: 'large', label: 'Large', dims: '12×7×3.5m', hint: '6+ people' },
];

const ORIENTATIONS = [
  { value: 'south', label: 'South-facing (best sun)' },
  { value: 'east', label: 'East-facing (morning sun)' },
  { value: 'west', label: 'West-facing (afternoon sun)' },
  { value: 'north', label: 'North-facing (least sun)' },
];

function ShapeButton({ active, onClick, shape }) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 flex flex-col items-center gap-1 py-2.5 px-1 rounded border text-xs transition-colors ${
        active
          ? 'bg-accent-blue/15 border-accent-blue text-accent-blue'
          : 'bg-[#0d1224] border-panel-border text-slate-400 hover:border-slate-600'
      }`}
    >
      <shape.Icon className="w-5 h-5" />
      <span className="font-medium">{shape.label}</span>
    </button>
  );
}

function SizeButton({ active, onClick, s }) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 flex flex-col items-center gap-0.5 py-2 rounded border text-xs transition-colors ${
        active
          ? 'bg-accent-blue/15 border-accent-blue text-accent-blue'
          : 'bg-[#0d1224] border-panel-border text-slate-400 hover:border-slate-600'
      }`}
    >
      <span className="font-medium">{s.label}</span>
      <span className="text-[9px] text-slate-500">{s.hint}</span>
    </button>
  );
}

export default function ShelterDesignSection() {
  const { shape, setShape, size, setSize, orientation, setOrientation } = useSimulation();
  const activeShape = SHAPES.find((s) => s.value === shape);

  return (
    <div>
      <div className="mb-3.5">
        <div className="text-[11px] text-slate-500 mb-1.5">Shape</div>
        <div className="flex gap-2">
          {SHAPES.map((s) => (
            <ShapeButton key={s.value} active={shape === s.value} onClick={() => setShape(s.value)} shape={s} />
          ))}
        </div>
        {activeShape && <p className="text-[10px] text-slate-500 mt-1.5">{activeShape.hint}</p>}
      </div>

      <div className="mb-3.5">
        <div className="text-[11px] text-slate-500 mb-1.5">Size</div>
        <div className="flex gap-2">
          {SIZES.map((s) => (
            <SizeButton key={s.value} active={size === s.value} onClick={() => setSize(s.value)} s={s} />
          ))}
        </div>
      </div>

      <div>
        <div className="text-[11px] text-slate-500 mb-1.5">Which way does the front face?</div>
        <Select value={orientation} onChange={setOrientation} options={ORIENTATIONS} />
      </div>
    </div>
  );
}
