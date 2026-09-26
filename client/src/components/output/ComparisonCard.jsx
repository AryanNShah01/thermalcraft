import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, Cell } from 'recharts';
import Panel from '../common/Panel';
import PanelTitle from '../common/PanelTitle';
import { IconSearch } from '../common/Icons';
import { useSimulation } from '../../context/SimulationContext';

const DEFAULT_TITLE = <PanelTitle icon={IconSearch} text="Comparing Every Option" />;

export default function ComparisonCard({ limit = 6, chartHeightClass = 'h-40', title = DEFAULT_TITLE }) {
  const { comparison, isComparing, comboKey, shape, orientation, size } = useSimulation();
  if (!comparison && !isComparing) return null;

  const top = (comparison?.top || []).slice(0, limit);
  const currentComboLabel = `${comboKey}_${orientation}_${size}_${shape}`;

  return (
    <Panel
      title={title}
      action={
        <span className="text-[10px] text-slate-400">
          {comparison ? `${comparison.configurationsEvaluated} configs scored` : 'Scoring…'}
        </span>
      }
    >
      {comparison?.best && (
        <div className="mb-3 rounded border border-accent-teal/40 bg-accent-teal/10 px-3 py-2">
          <div className="text-[9px] text-accent-teal uppercase tracking-wide">Recommended Design</div>
          <div className="text-sm text-slate-100 font-semibold">{comparison.best.label}</div>
          <div className="text-[10px] text-slate-400">Quick-estimate score {comparison.best.efficiencyScore}</div>
        </div>
      )}

      <div className="text-[10px] text-slate-500 mb-1.5">
        Every shape, direction and material combo, ranked by a fast estimate so all of them can be compared instantly.
        These are ranking scores, not ANSYS results — run a design to get its real, solved score.
      </div>
      <div className={chartHeightClass}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={top} layout="vertical" margin={{ top: 0, right: 24, bottom: 0, left: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1a2138" horizontal={false} />
            <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 9, fill: '#64748b' }} tickLine={false} axisLine={{ stroke: '#26304f' }} />
            <YAxis
              type="category"
              dataKey="label"
              tick={{ fontSize: 8, fill: '#94a3b8' }}
              tickLine={false}
              axisLine={false}
              width={140}
            />
            <Tooltip
              contentStyle={{ background: '#12182b', border: '1px solid #26304f', fontSize: 11 }}
              labelStyle={{ color: '#cbd5e1' }}
              itemStyle={{ color: '#e2e8f0' }}
              formatter={(v) => [v, 'Estimate score']}
            />
            <Bar dataKey="efficiencyScore" radius={[0, 3, 3, 0]}>
              {top.map((d) => (
                <Cell
                  key={d.comboLabel}
                  fill={d.comboLabel === currentComboLabel ? '#4f8bf2' : d.comboLabel === comparison.best.comboLabel ? '#3fb6c4' : '#2a3355'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}
