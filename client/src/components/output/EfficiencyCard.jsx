import Panel from '../common/Panel';
import PanelTitle from '../common/PanelTitle';
import { IconTrophy } from '../common/Icons';
import { useSimulation } from '../../context/SimulationContext';

export default function EfficiencyCard() {
  const { result } = useSimulation();
  if (!result) return null;

  return (
    <Panel title={<PanelTitle icon={IconTrophy} text="Best Design Found So Far" />}>
      <p className="text-xs text-slate-500 mb-1">
        Out of everything tried in the comparison sweep, this combination performed best:
      </p>
      <p className="text-sm text-slate-100 font-semibold">{result.mostEfficientCombo}</p>
      <p className="text-[11px] text-slate-500 mt-1">
        See the full ranked list in the{' '}
        <span className="text-accent-blue">Compare &amp; History</span> tab.
      </p>
    </Panel>
  );
}
