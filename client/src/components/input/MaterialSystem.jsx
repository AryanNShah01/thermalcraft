import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Tooltip from '../common/Tooltip';
import { IconInfo } from '../common/Icons';
import { useSimulation } from '../../context/SimulationContext';

function MaterialCard({ material, onAdd }) {
  return (
    <div className="flex items-center gap-2.5 bg-[#0d1224] border border-panel-border rounded px-2.5 py-2 hover:border-slate-600 transition-colors">
      <span className="w-3 h-3 rounded-sm shrink-0 mt-0.5 self-start" style={{ backgroundColor: material.color }} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1">
          <span className="text-xs text-slate-200 font-medium">{material.name}</span>
          <Tooltip
            text={`Thickness ${material.thicknessCm}cm · density ${material.density}kg/m³ · conductivity ${material.thermalConductivity}W/mK · heat capacity ${material.heatCapacity}kJ/kgK`}
          >
            <IconInfo className="w-3 h-3 text-slate-600 hover:text-slate-400" />
          </Tooltip>
        </div>
        <div className="text-[10px] text-slate-500 leading-snug">{material.description}</div>
      </div>
      <button
        onClick={() => onAdd(material.id)}
        className="text-[10px] px-2 py-1 rounded bg-accent-blue/15 text-accent-blue border border-accent-blue/30 hover:bg-accent-blue/25 transition-colors shrink-0"
      >
        + Add
      </button>
    </div>
  );
}

// Builds a display-only "material" object for a custom layer from its raw
// typed properties, so WallLayerRow can render it exactly like a preset.
function customLayerAsMaterial(customProps) {
  return {
    name: customProps.name?.trim() || 'Custom Material',
    thicknessCm: customProps.thicknessCm,
    density: customProps.density,
    thermalConductivity: customProps.thermalConductivity,
    heatCapacity: customProps.heatCapacity,
    color: '#94a3b8',
  };
}

function NumberField({ label, unit, value, onChange, step = 0.01, min = 0 }) {
  return (
    <label className="flex-1 min-w-0">
      <span className="block text-[9px] text-slate-500 mb-0.5">{label}</span>
      <div className="flex items-center gap-1 bg-[#0a0e1a] border border-panel-border rounded px-1.5 py-1">
        <input
          type="number"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          step={step}
          min={min}
          className="w-full min-w-0 bg-transparent text-[11px] text-slate-200 outline-none"
        />
        <span className="text-[9px] text-slate-600 shrink-0">{unit}</span>
      </div>
    </label>
  );
}

function CustomMaterialForm({ onAdd }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', thermalConductivity: '', density: '', heatCapacity: '', thicknessCm: '' });

  const set = (field) => (value) => setForm((f) => ({ ...f, [field]: value }));
  const isValid =
    Number(form.thermalConductivity) > 0 && Number(form.density) > 0 && Number(form.heatCapacity) > 0 && Number(form.thicknessCm) > 0;

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="w-full text-[10px] text-slate-400 border border-dashed border-panel-border rounded px-2.5 py-2 hover:border-slate-500 hover:text-slate-300 transition-colors"
      >
        + Use a material not in this list
      </button>
    );
  }

  return (
    <div className="bg-[#0d1224] border border-panel-border rounded px-2.5 py-2.5 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[10px] text-slate-300 font-medium">Custom material</span>
        <button onClick={() => setOpen(false)} className="text-[10px] text-slate-500 hover:text-slate-300">
          Cancel
        </button>
      </div>
      <p className="text-[9px] text-slate-500 leading-snug">
        Know the real properties of a material ANSYS doesn't have preset (e.g. from a datasheet or standard
        reference)? Type them in — this feeds the actual simulation, not just a label.
      </p>
      <label className="block">
        <span className="block text-[9px] text-slate-500 mb-0.5">Name (optional)</span>
        <input
          type="text"
          value={form.name}
          onChange={(e) => set('name')(e.target.value)}
          placeholder="e.g. Compressed Stabilized Earth Block"
          className="w-full bg-[#0a0e1a] border border-panel-border rounded px-2 py-1 text-[11px] text-slate-200 outline-none"
        />
      </label>
      <div className="flex gap-1.5">
        <NumberField label="Conductivity" unit="W/mK" value={form.thermalConductivity} onChange={set('thermalConductivity')} />
        <NumberField label="Density" unit="kg/m³" step={1} value={form.density} onChange={set('density')} />
      </div>
      <div className="flex gap-1.5">
        <NumberField label="Specific heat" unit="kJ/kgK" value={form.heatCapacity} onChange={set('heatCapacity')} />
        <NumberField label="Thickness" unit="cm" step={1} value={form.thicknessCm} onChange={set('thicknessCm')} />
      </div>
      <button
        onClick={() => {
          onAdd({
            name: form.name,
            thermalConductivity: Number(form.thermalConductivity),
            density: Number(form.density),
            heatCapacity: Number(form.heatCapacity),
            thicknessCm: Number(form.thicknessCm),
          });
          setForm({ name: '', thermalConductivity: '', density: '', heatCapacity: '', thicknessCm: '' });
          setOpen(false);
        }}
        disabled={!isValid}
        className="w-full text-[10px] px-2 py-1.5 rounded bg-accent-blue/15 text-accent-blue border border-accent-blue/30 hover:bg-accent-blue/25 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
      >
        + Add to wall
      </button>
    </div>
  );
}

function WallLayerRow({ layer, material, onRemove, disabled }) {
  if (!material) return null;
  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -16, height: 0 }}
      animate={{ opacity: 1, x: 0, height: 'auto' }}
      exit={{ opacity: 0, x: 16, height: 0 }}
      transition={{ duration: 0.28, ease: 'easeOut' }}
      className="flex items-center gap-2 overflow-hidden"
    >
      <Tooltip text={`${material.name} — ${material.thicknessCm}cm thick`} className="flex-1">
        <div className="h-6 rounded-sm w-full" style={{ backgroundColor: material.color, opacity: 0.85 }} />
      </Tooltip>
      <span className="text-[10px] text-slate-400 w-24 truncate">{material.name}</span>
      <button
        onClick={() => onRemove(layer.uid)}
        disabled={disabled}
        className="text-[10px] text-slate-500 hover:text-accent-red disabled:opacity-20 disabled:cursor-not-allowed w-4"
      >
        ✕
      </button>
    </motion.div>
  );
}

export default function MaterialSystem() {
  const { materials, wallLayers, addLayer, addCustomLayer, removeLayer } = useSimulation();
  const materialsById = Object.fromEntries(materials.map((m) => [m.id, m]));
  const hasCustomLayer = wallLayers.some((l) => l.materialId === 'custom');

  return (
    <div>
      <p className="text-[11px] text-slate-500 mb-2">
        Pick what your walls are made of. Stack more than one for a composite wall — e.g. Rammed Earth + PCM.
      </p>
      <div className="space-y-1.5 mb-2">
        {materials.map((m) => (
          <MaterialCard key={m.id} material={m} onAdd={addLayer} />
        ))}
      </div>
      {!hasCustomLayer && (
        <div className="mb-3">
          <CustomMaterialForm onAdd={addCustomLayer} />
        </div>
      )}

      <div className="text-[11px] text-slate-500 mb-1.5">Your wall (outside → inside)</div>
      <div className="bg-[#0d1224] border border-panel-border rounded p-2 space-y-1.5 min-h-[52px]">
        <AnimatePresence initial={false} mode="popLayout">
          {wallLayers.map((layer) => (
            <WallLayerRow
              key={layer.uid}
              layer={layer}
              material={layer.materialId === 'custom' ? customLayerAsMaterial(layer.customProps) : materialsById[layer.materialId]}
              onRemove={removeLayer}
              disabled={wallLayers.length <= 1}
            />
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
