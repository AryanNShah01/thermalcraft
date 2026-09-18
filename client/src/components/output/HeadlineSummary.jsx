import { IconHome, IconCheck, IconInfo } from '../common/Icons';
import Tooltip from '../common/Tooltip';
import { useSimulation } from '../../context/SimulationContext';

function ratingFor(score) {
  if (score >= 80) return { word: 'Excellent', color: '#3fb6c4' };
  if (score >= 65) return { word: 'Good', color: '#4f8bf2' };
  if (score >= 50) return { word: 'Fair', color: '#e8a03f' };
  return { word: 'Needs work', color: '#e8664b' };
}

const average = (arr) => (arr?.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

export default function HeadlineSummary() {
  const { result } = useSimulation();
  if (!result) return null;

  const avgInside = average(result.insideTemp?.values);
  const avgOutside = average(result.ambientTemp?.values);
  const delta = avgInside - avgOutside;
  const rating = ratingFor(result.efficiencyScore);
  const fmt = (n) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}°C`;

  return (
    <div className="rounded-lg border border-panel-border bg-gradient-to-r from-panel to-[#111a30] px-5 py-4 mb-3">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <p className="text-[15px] leading-relaxed text-slate-100 max-w-2xl flex items-start gap-2">
          <IconHome className="w-5 h-5 text-accent-teal shrink-0 mt-0.5" />
          <span>
            Inside stays <span className="font-bold text-accent-teal">{fmt(avgInside)}</span> while
            it's <span className="font-bold text-accent-blue">{fmt(avgOutside)}</span> outside — that's{' '}
            <span className="font-bold text-white">{Math.abs(delta).toFixed(1)}°C warmer</span> than
            the air around it, with roughly{' '}
            <span className="font-bold text-accent-teal">{result.energySavedPercent}% less heating</span>{' '}
            needed than an unimproved structure in the same spot.
          </span>
        </p>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-2xl font-bold" style={{ color: rating.color }}>
            {result.efficiencyScore}%
          </span>
          <span
            className="text-[11px] font-semibold px-2 py-1 rounded-full"
            style={{ color: rating.color, backgroundColor: `${rating.color}22`, border: `1px solid ${rating.color}55` }}
          >
            {rating.word}
          </span>
        </div>
      </div>

      {result.source === 'ansys-live' && result.rawPhysics ? (
        <div className="mt-3 pt-3 border-t border-panel-border/60 flex items-center gap-1.5 text-[10px] text-accent-teal">
          <IconCheck className="w-3 h-3 shrink-0" />
          <span>
            Verified — solved by a real ANSYS MAPDL finite-element run in{' '}
            <span className="font-semibold">{result.rawPhysics.execution_time_seconds}s</span>, energy
            balance {result.rawPhysics.energy_balance_conserved ? 'conserved' : 'off'} (
            {result.rawPhysics.energy_balance_residual_pct}% residual)
          </span>
          <Tooltip
            text="This came from an actual PyMAPDL thermal FEA solve on this machine's ANSYS install, not a formula. The First Law energy-balance check confirms the solver's numbers are physically consistent."
            className="inline-flex shrink-0"
          >
            <IconInfo className="w-3 h-3 text-slate-500" />
          </Tooltip>
        </div>
      ) : result.source !== 'ansys-live' ? (
        <div className="mt-3 pt-3 border-t border-panel-border/60 flex items-center gap-1.5 text-[10px] text-slate-500">
          <IconInfo className="w-3 h-3 shrink-0" />
          <span>Estimated result — the ANSYS service wasn't reachable for this run, so a fast approximation was used instead.</span>
        </div>
      ) : null}
    </div>
  );
}
