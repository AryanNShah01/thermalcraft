import { Select } from '../common/Field';
import { IconCheck } from '../common/Icons';
import { useSimulation } from '../../context/SimulationContext';

const SEASONS = [
  { value: 'winter', label: 'Winter' },
  { value: 'summer', label: 'Summer' },
];

export default function LocationSection() {
  const {
    regions,
    region,
    setRegion,
    season,
    setSeason,
    dateRange,
    setDateRange,
    dateRangePresets,
    climate,
  } = useSimulation();

  const regionOptions = regions.length
    ? regions.map((r) => ({ value: r.value, label: r.label }))
    : [{ value: 'ladakh', label: 'Ladakh' }];
  const activeRegion = regions.find((r) => r.value === region);

  return (
    <div>
      <p className="text-[11px] text-slate-500 mb-3">
        Pick a region and season — we'll pull real recent weather for it automatically.
      </p>
      <div className="grid grid-cols-2 gap-2 mb-3">
        <div>
          <div className="text-[10px] text-slate-500 mb-1">Region</div>
          <Select value={region} onChange={setRegion} options={regionOptions} />
        </div>
        <div>
          <div className="text-[10px] text-slate-500 mb-1">Season</div>
          <Select value={season} onChange={setSeason} options={SEASONS} />
        </div>
      </div>
      <div>
        <div className="text-[10px] text-slate-500 mb-1">Week to simulate</div>
        <Select value={dateRange} onChange={setDateRange} options={dateRangePresets} />
      </div>
      <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-panel-border/60">
        <div className="text-[10px] text-slate-500 flex items-center">Coordinates</div>
        <div className="text-[10px] text-slate-400 font-mono text-right">
          {activeRegion ? `${activeRegion.latitude}°N, ${activeRegion.longitude}°E` : '—'}
        </div>
        {activeRegion && (
          <>
            <div className="text-[10px] text-slate-500 flex items-center">Elevation</div>
            <div className="text-[10px] text-slate-400 font-mono text-right">{activeRegion.elevationM} m</div>
          </>
        )}
      </div>
      {climate && (
        <p className="text-[10px] text-accent-blue mt-2 flex items-center gap-1">
          <IconCheck className="w-3 h-3 shrink-0" />
          {climate.label}
        </p>
      )}
    </div>
  );
}
