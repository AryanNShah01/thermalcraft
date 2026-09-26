import { IconArrowLeft, IconCheck, IconInfo, IconHome } from '../common/Icons';
import { useSimulation } from '../../context/SimulationContext';
import { SHAPE_LABELS, REGION_LABELS, cap, scoreRating, materialNames } from './labels';

const average = (arr) => (arr?.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
const fmt = (n) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}°C`;

function ScoreGauge({ score, color }) {
  const r = 52;
  const circumference = 2 * Math.PI * r;
  const arc = circumference * 0.75; // 270° gauge
  const filled = arc * Math.max(0, Math.min(1, score / 100));
  return (
    <svg viewBox="0 0 140 140" className="w-40 h-40">
      <g transform="rotate(135 70 70)">
        <circle cx="70" cy="70" r={r} fill="none" stroke="#1a2138" strokeWidth="11" strokeLinecap="round" strokeDasharray={`${arc} ${circumference}`} />
        <circle
          cx="70"
          cy="70"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circumference}`}
          style={{ transition: 'stroke-dasharray 0.8s ease' }}
        />
      </g>
      <text x="70" y="72" textAnchor="middle" fill="#f1f5f9" fontSize="30" fontWeight="700">
        {score}%
      </text>
      <text x="70" y="92" textAnchor="middle" fill="#8392ad" fontSize="10" letterSpacing="1">
        EFFICIENCY
      </text>
    </svg>
  );
}

function Chip({ children }) {
  return (
    <span className="text-[11px] text-slate-300 bg-[#0d1224] border border-panel-border rounded-full px-2.5 py-1">
      {children}
    </span>
  );
}

export default function ScoreHero({ onEditDesign }) {
  const { result, resultInputs, materials } = useSimulation();
  if (!result) return null;

  const inputs = resultInputs || {};
  const avgInside = average(result.insideTemp?.values);
  const avgOutside = average(result.ambientTemp?.values);
  const delta = avgInside - avgOutside;
  const rating = scoreRating(result.efficiencyScore, result.source);
  const openings = inputs.openings || {};
  const layers = materialNames(inputs.materialCombo, materials, inputs.customMaterial);

  return (
    <section className="rounded-xl border border-panel-border bg-gradient-to-br from-panel via-panel to-[#10203a] shadow-panel p-6">
      <div className="flex items-start justify-between gap-6 flex-wrap">
        <div className="flex-1 min-w-[320px]">
          <button
            onClick={onEditDesign}
            className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-slate-200 mb-3 transition-colors"
          >
            <IconArrowLeft className="w-3.5 h-3.5" />
            Back to Design Studio
          </button>
          <h1 className="text-xl font-semibold text-slate-100 tracking-tight">Simulation results</h1>
          <p className="text-[17px] leading-relaxed text-slate-200 mt-2 max-w-3xl flex items-start gap-2.5">
            <IconHome className="w-5 h-5 text-accent-teal shrink-0 mt-1" />
            <span>
              Inside stays <span className="font-bold text-accent-orange">{fmt(avgInside)}</span> while it's{' '}
              <span className="font-bold text-accent-blue">{fmt(avgOutside)}</span> outside —{' '}
              <span className="font-bold text-white">{Math.abs(delta).toFixed(1)}°C warmer</span>, with about{' '}
              <span className="font-bold text-accent-teal">{result.energySavedPercent}% less heating</span> needed than an
              unimproved structure in the same spot.
            </span>
          </p>

          <div className="flex flex-wrap gap-1.5 mt-4">
            <Chip>
              {REGION_LABELS[inputs.region] || cap(inputs.region)} ·{' '}
              {inputs.dateRange === 'live' ? 'Live weather today' : `${cap(inputs.season)} past week`}
            </Chip>
            <Chip>
              {SHAPE_LABELS[inputs.shape] || cap(inputs.shape)} · {cap(inputs.size)}
            </Chip>
            <Chip>{cap(inputs.orientation)}-facing</Chip>
            <Chip>{layers.join(' + ')}</Chip>
            <Chip>
              {openings.doors} door{openings.doors === 1 ? '' : 's'} · {openings.windows} window
              {openings.windows === 1 ? '' : 's'} · {openings.ventilation} airflow
            </Chip>
          </div>

          <div className="mt-4 text-[11px] flex items-center gap-1.5">
            {result.source === 'ansys-live' && result.rawPhysics ? (
              <span className="text-accent-teal inline-flex items-center gap-1.5">
                <IconCheck className="w-3.5 h-3.5" />
                Solved by a real ANSYS MAPDL finite-element run in {result.rawPhysics.execution_time_seconds}s
              </span>
            ) : (
              <span className="text-slate-500 inline-flex items-center gap-1.5">
                <IconInfo className="w-3.5 h-3.5" />
                Estimated result — the ANSYS service wasn't reachable, so the fast estimator was used.
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col items-center">
          <ScoreGauge score={result.efficiencyScore} color={rating.color} />
          <span
            className="-mt-3 text-xs font-semibold px-3 py-1 rounded-full"
            style={{ color: rating.color, backgroundColor: `${rating.color}1f`, border: `1px solid ${rating.color}55` }}
          >
            {rating.word}
          </span>
          <span className="text-[11px] text-slate-500 mt-2">{result.energySavedPercent}% energy saved</span>
        </div>
      </div>
    </section>
  );
}
