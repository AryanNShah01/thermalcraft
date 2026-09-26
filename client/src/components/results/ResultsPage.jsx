import { useEffect, useState } from 'react';
import Panel from '../common/Panel';
import PanelTitle from '../common/PanelTitle';
import { IconCube } from '../common/Icons';
import ShelterViewport from '../output/ShelterViewport';
import InsideTempCard from '../output/InsideTempCard';
import SolarEnergyCard from '../output/SolarEnergyCard';
import HeatFlowCard from '../output/HeatFlowCard';
import ScoreHero from './ScoreHero';
import ScoreBreakdown from './ScoreBreakdown';
import AiSummaryCard from './AiSummaryCard';
import { fetchAnalysis, fetchSummary } from '../../api/client';
import { useSimulation } from '../../context/SimulationContext';

const LEGEND = [
  { label: 'Roof', color: '#ff7a55', key: 'roofW' },
  { label: 'Walls & Floor', color: '#ffb44d', key: 'wallW' },
  { label: 'Doors & windows', color: '#6aa8ff', key: 'openingsW' },
];

function HeatFlowView({ result, resultInputs }) {
  return (
    <Panel className="h-full" title={<PanelTitle icon={IconCube} text="Heat Flow View" />}>
      <p className="text-xs text-slate-400 -mt-1 mb-3">
        Each glowing particle is heat leaving the shelter. Denser streams mean more watts escaping from that surface;
        the sun sits where it really would for your orientation and season.
      </p>
      <div className="relative h-[420px] -mx-4 -mb-4 rounded-b-lg overflow-hidden">
        <ShelterViewport showHeatFlow frozenInputs={resultInputs} />
        <div className="absolute bottom-3 left-3 flex flex-col gap-1 bg-black/55 border border-white/10 rounded-lg px-3 py-2 backdrop-blur-sm">
          {LEGEND.map((l) => {
            const w = result.heatFlow?.[l.key] || 0;
            const isGain = w < 0;
            return (
              <div key={l.key} className="flex items-center gap-2 text-[11px] text-slate-200">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: isGain ? '#3fb6c4' : l.color, boxShadow: `0 0 8px ${isGain ? '#3fb6c4' : l.color}` }}
                />
                <span className="w-28">{l.label}</span>
                <span className="tabular-nums" style={{ color: isGain ? '#3fb6c4' : '#94a3b8' }}>
                  {isGain ? `gaining ${Math.round(Math.abs(w))} W` : `${Math.round(w)} W`}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </Panel>
  );
}

export default function ResultsPage({ onEditDesign }) {
  const { result, resultInputs } = useSimulation();
  const [analysis, setAnalysis] = useState(null);
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState(null);

  useEffect(() => {
    if (!result) return undefined;
    let cancelled = false;
    setAnalysis(null);
    setSummary(null);
    setSummaryError(null);
    fetchAnalysis({ inputs: resultInputs, result }).then((a) => !cancelled && setAnalysis(a));
    fetchSummary({ inputs: resultInputs, result })
      .then((s) => !cancelled && setSummary(s))
      .catch((err) => !cancelled && setSummaryError(err.message));
    return () => {
      cancelled = true;
    };
  }, [result, resultInputs]);

  if (!result) return null;

  return (
    <div className="flex-1 h-full overflow-y-auto">
      <div className="max-w-[1500px] mx-auto p-5 space-y-4">
        <ScoreHero onEditDesign={onEditDesign} />

        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-4">
          <AiSummaryCard summary={summary} error={summaryError} />
          <HeatFlowView result={result} resultInputs={resultInputs} />
        </div>

        <InsideTempCard />

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <SolarEnergyCard />
          <HeatFlowCard />
        </div>

        <ScoreBreakdown analysis={analysis} result={result} />
      </div>
    </div>
  );
}
