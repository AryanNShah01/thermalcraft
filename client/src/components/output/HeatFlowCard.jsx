import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, Cell, LabelList } from 'recharts';
import Panel from '../common/Panel';
import PanelTitle from '../common/PanelTitle';
import { IconFlame } from '../common/Icons';
import { useSimulation } from '../../context/SimulationContext';

const COLORS = { Roof: '#e8664b', 'Walls & Floor': '#e8a03f', 'Doors & windows': '#4f8bf2' };
const TICK = { fontSize: 11, fill: '#8392ad' };

export default function HeatFlowCard() {
  const { result } = useSimulation();
  if (!result) return null;

  const { roofW, wallW, openingsW } = result.heatFlow;
  const totalW = roofW + wallW + openingsW;
  const pct = (w) => (totalW > 0 ? Math.round((w / totalW) * 100) : 0);
  const data = [
    { part: 'Roof', watts: roofW, percent: pct(roofW) },
    { part: 'Walls & Floor', watts: wallW, percent: pct(wallW) },
    { part: 'Doors & windows', watts: openingsW, percent: pct(openingsW) },
  ];
  const biggest = [...data].sort((a, b) => b.watts - a.watts)[0];

  return (
    <Panel
      className="h-full"
      title={<PanelTitle icon={IconFlame} text="Where Heat Escapes" />}
      action={<span className="text-sm text-slate-200 font-semibold">{Math.round(totalW)} W total loss</span>}
    >
      <p className="text-xs text-slate-400 mb-3">
        How the lost heat splits across the envelope.{' '}
        {biggest && (
          <>
            <span className="font-medium" style={{ color: COLORS[biggest.part] }}>
              {biggest.part}
            </span>{' '}
            leak the most ({biggest.percent}%) — that's the first place to improve.
          </>
        )}
      </p>
      <div className="grid grid-cols-3 gap-2 mb-3">
        {data.map((d) => (
          <div key={d.part} className="rounded-lg border border-panel-border bg-[#0d1224] px-3 py-2">
            <div className="text-[10px] uppercase tracking-wide text-slate-500">{d.part}</div>
            <div className="text-lg font-semibold tabular-nums" style={{ color: COLORS[d.part] }}>
              {Math.round(d.watts)} W
            </div>
            <div className="h-1 rounded-full bg-[#1a2138] mt-1.5 overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${d.percent}%`, backgroundColor: COLORS[d.part] }} />
            </div>
          </div>
        ))}
      </div>
      <div className="h-40">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 48, bottom: 0, left: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1a2138" horizontal={false} />
            <XAxis type="number" tick={TICK} tickLine={false} axisLine={{ stroke: '#26304f' }} unit=" W" />
            <YAxis type="category" dataKey="part" tick={TICK} tickLine={false} axisLine={false} width={110} />
            <Tooltip
              cursor={{ fill: 'rgba(255,255,255,0.04)' }}
              contentStyle={{ background: '#12182b', border: '1px solid #26304f', fontSize: 12, borderRadius: 8 }}
              labelStyle={{ color: '#cbd5e1' }}
              itemStyle={{ color: '#e2e8f0' }}
              formatter={(v, _name, item) => [`${v} W (${item.payload.percent}%)`, 'Heat loss']}
            />
            <Bar dataKey="watts" radius={[0, 4, 4, 0]} barSize={22}>
              {data.map((d) => (
                <Cell key={d.part} fill={COLORS[d.part]} />
              ))}
              <LabelList dataKey="percent" position="right" formatter={(v) => `${v}%`} fill="#cbd5e1" fontSize={11} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}
