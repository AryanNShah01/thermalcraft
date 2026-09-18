import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, Cell } from 'recharts';
import Panel from '../common/Panel';
import PanelTitle from '../common/PanelTitle';
import { IconFlame } from '../common/Icons';
import { useSimulation } from '../../context/SimulationContext';

const COLORS = { Roof: '#e8664b', Wall: '#e8a03f', Openings: '#4f8bf2' };

export default function HeatFlowCard() {
  const { result } = useSimulation();
  if (!result) return null;

  const { roofW, wallW, openingsW } = result.heatFlow;
  const totalW = roofW + wallW + openingsW;
  const pct = (w) => (totalW > 0 ? Math.round((w / totalW) * 100) : 0);
  const data = [
    { part: 'Roof', watts: roofW, percent: pct(roofW) },
    { part: 'Wall', watts: wallW, percent: pct(wallW) },
    { part: 'Openings', watts: openingsW, percent: pct(openingsW) },
  ];

  return (
    <Panel
      title={<PanelTitle icon={IconFlame} text="Where Heat Escapes at Night" />}
      action={<span className="text-xs text-slate-300 font-semibold">{totalW} W total loss</span>}
    >
      <p className="text-[10px] text-slate-500 mb-2">
        Once the sun goes down, this is where the warmth leaks back out — roof, walls, or doors and
        windows. The longest bar is your biggest opportunity to improve the design.
      </p>
      <div className="grid grid-cols-3 gap-2 mb-2">
        {data.map((d) => (
          <div
            key={d.part}
            className="rounded border border-panel-border bg-[#0d1224] px-2 py-1.5 text-center"
          >
            <div className="text-[9px] text-slate-500">{d.part}</div>
            <div className="text-sm font-semibold tabular-nums" style={{ color: COLORS[d.part] }}>
              {d.watts}W
            </div>
            <div className="text-[9px] text-slate-500 tabular-nums">{d.percent}%</div>
          </div>
        ))}
      </div>
      <div className="h-20">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1a2138" horizontal={false} />
            <XAxis type="number" tick={{ fontSize: 9, fill: '#64748b' }} tickLine={false} axisLine={{ stroke: '#26304f' }} />
            <YAxis type="category" dataKey="part" tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} axisLine={false} width={54} />
            <Tooltip
              contentStyle={{ background: '#12182b', border: '1px solid #26304f', fontSize: 11 }}
              labelStyle={{ color: '#cbd5e1' }}
              itemStyle={{ color: '#e2e8f0' }}
              formatter={(v, _name, item) => [`${v} W (${item.payload.percent}%)`, 'Heat loss']}
            />
            <Bar dataKey="watts" radius={[0, 3, 3, 0]}>
              {data.map((d) => (
                <Cell key={d.part} fill={COLORS[d.part]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}
