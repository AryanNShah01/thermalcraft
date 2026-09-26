import Panel from '../common/Panel';
import PanelTitle from '../common/PanelTitle';
import { IconTrophy } from '../common/Icons';
import { RATING_STYLES } from './labels';

function Skeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 animate-pulse">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="h-36 rounded-lg bg-[#0d1224] border border-panel-border" />
      ))}
    </div>
  );
}

function ScoreMath({ score, heatFlow }) {
  if (score.kind === 'u-value') {
    return (
      <div className="font-mono text-[12px] text-slate-300 leading-relaxed space-y-0.5">
        <div>
          net heat lost = {heatFlow.roofW} ({heatFlow.roofW < 0 ? 'roof, gaining' : 'roof'}) + {heatFlow.wallW} (walls) +{' '}
          {heatFlow.openingsW} (air) = <span className="text-accent-orange">{score.totalLossW} W</span>
        </div>
        <div>
          per degree = {score.totalLossW} W ÷ {score.deltaT}°C inside-outside gap = {score.heatLossCoeff} W/K
        </div>
        <div>
          per m² = {score.heatLossCoeff} ÷ {score.envelopeArea} m² envelope ={' '}
          <span className="text-accent-orange">U = {score.uEffective} W/m²K</span> (unimproved: {score.uReference})
        </div>
        <div>
          score = 100 × (1 − {score.uEffective} ÷ {score.uReference}) = {score.rawScore} →{' '}
          <span className="text-accent-teal font-semibold">{score.finalScore}%</span>
        </div>
      </div>
    );
  }
  const m = score.multipliers;
  return (
    <div className="font-mono text-[12px] text-slate-300 leading-relaxed">
      <div>
        combined = {m.insulation} (insulation) × {m.orientation} (orientation) × {m.shape} (shape) × {m.size} (size)
      </div>
      <div>
        score = 40 + 55 × combined − 12 × ({m.openings} − 1) = {score.rawScore} →{' '}
        <span className="text-accent-teal font-semibold">{score.finalScore}%</span>
      </div>
    </div>
  );
}

export default function ScoreBreakdown({ analysis, result }) {
  return (
    <Panel title={<PanelTitle icon={IconTrophy} text={`Why ${result.efficiencyScore}%? — the science behind the score`} />}>
      {!analysis ? (
        <Skeleton />
      ) : (
        <>
          <div className="rounded-lg border border-accent-blue/25 bg-accent-blue/[0.06] px-4 py-3 mb-4">
            <div className="text-[10px] uppercase tracking-wider text-accent-blue mb-1">How the score is calculated</div>
            <p className="text-xs text-slate-300 mb-2">{analysis.score.explanation}</p>
            <ScoreMath score={analysis.score} heatFlow={result.heatFlow} />
          </div>

          <p className="text-xs text-slate-400 mb-3">
            Each physical factor below feeds that number. Green factors are helping your design; amber and red are where
            the heat is getting out.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {analysis.factors.map((f) => {
              const style = RATING_STYLES[f.rating];
              return (
                <div
                  key={f.key}
                  className="rounded-lg border bg-[#0d1224] p-3.5 flex flex-col"
                  style={{ borderColor: `${style.color}40` }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-200">{f.label}</span>
                    <span
                      className="text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                      style={{ color: style.color, backgroundColor: `${style.color}1a` }}
                    >
                      {style.label}
                    </span>
                  </div>
                  <div className="mt-1 mb-2">
                    <span className="text-xl font-semibold tabular-nums" style={{ color: style.color }}>
                      {f.value}
                    </span>
                    {f.unit && <span className="text-[11px] text-slate-500 ml-1">{f.unit}</span>}
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">{f.detail}</p>
                  <p className="text-[11px] text-slate-500 leading-relaxed mt-2 pt-2 border-t border-panel-border/70">
                    <span className="text-slate-400 font-medium">Why it matters: </span>
                    {f.science}
                  </p>
                </div>
              );
            })}
          </div>
        </>
      )}
    </Panel>
  );
}
