import Panel from '../common/Panel';
import PanelTitle from '../common/PanelTitle';
import { IconClipboard } from '../common/Icons';
import { useSimulation } from '../../context/SimulationContext';

const SHAPE_LABELS = { rectangular: 'House', dome: 'Dome', vault: 'Vault' };
const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export default function RunHistoryCard({ maxHeightClass = 'max-h-40' }) {
  const { history } = useSimulation();
  if (!history?.length) return null;

  return (
    <Panel
      title={<PanelTitle icon={IconClipboard} text="Your Past Runs" />}
      action={<span className="text-[10px] text-slate-400">Auto-saved</span>}
    >
      <div className={`space-y-1.5 overflow-y-auto ${maxHeightClass}`}>
        {history.map((run) => (
          <div
            key={run.id}
            className="flex items-center justify-between bg-[#0d1224] border border-panel-border rounded px-2.5 py-1.5"
          >
            <div className="min-w-0">
              <div className="text-[11px] text-slate-200 truncate">
                {SHAPE_LABELS[run.shape] || capitalize(run.shape)} · {capitalize(run.orientation)}-facing ·{' '}
                {run.materialCombo}
              </div>
              <div className="text-[9px] text-slate-500">
                {capitalize(run.region)} · {capitalize(run.season)} · {new Date(run.createdAt).toLocaleString()}
              </div>
            </div>
            <div className="text-xs font-semibold text-accent-teal shrink-0 ml-2">{run.efficiencyScore}%</div>
          </div>
        ))}
      </div>
    </Panel>
  );
}
