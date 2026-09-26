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
  const isLive = dateRange === 'live';
  const current = isLive ? climate?.current : null;

  return (
    <div>
      <p className="text-[11px] text-slate-500 mb-3">
        Simulate with today's real weather, or pick a real past week to see how the design copes with deep winter.
      </p>
      <div className="mb-3">
        <div className="text-[10px] text-slate-500 mb-1">Weather to simulate</div>
        <Select value={dateRange} onChange={setDateRange} options={dateRangePresets} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <div className="text-[10px] text-slate-500 mb-1">Region</div>
          <Select value={region} onChange={setRegion} options={regionOptions} />
        </div>
        <div>
          <div className="text-[10px] text-slate-500 mb-1">Season{isLive && ' (today)'}</div>
          <div className={isLive ? 'opacity-50 pointer-events-none' : ''}>
            <Select value={season} onChange={setSeason} options={SEASONS} />
          </div>
        </div>
      </div>
      {current && (
        <div className="mt-3 flex items-center justify-between rounded-lg border border-accent-teal/30 bg-accent-teal/[0.07] px-3 py-2">
          <div>
            <div className="text-[10px] text-accent-teal flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-accent-teal animate-pulse" />
              Right now in {activeRegion?.label || region}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              Observed {new Date(current.observedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} local ·
              wind {current.windSpeed} m/s · {current.cloudCover}% cloud
            </div>
          </div>
          <div className="text-xl font-semibold text-slate-100 tabular-nums">
            {current.temp > 0 ? '+' : ''}
            {current.temp}°C
          </div>
        </div>
      )}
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
