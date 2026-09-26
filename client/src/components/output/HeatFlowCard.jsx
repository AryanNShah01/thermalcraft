import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, Cell, LabelList, ReferenceLine } from 'recharts';
import Panel from '../common/Panel';
import PanelTitle from '../common/PanelTitle';
import { IconFlame, IconSun } from '../common/Icons';
import { useSimulation } from '../../context/SimulationContext';

const LOSS_COLORS = { Roof: '#e8664b', 'Walls & Floor': '#e8a03f', 'Doors & windows': '#4f8bf2' };
const GAIN_COLOR = '#3fb6c4';
const TICK = { fontSize: 11, fill: '#8392ad' };

export default function HeatFlowCard() {
  const { result } = useSimulation();
  if (!result) return null;

  const { roofW, wallW, openingsW } = result.heatFlow;
  const netW = roofW + wallW + openingsW;
  // A surface can come out negative — e.g. strong sun on the roof adding more
  // heat than it loses. That's a real, useful result, not an error, so it's
  // labelled and colored as a gain rather than shown as a "negative loss".
  const lossTotal = [roofW, wallW, openingsW].filter((w) => w > 0).reduce((a, b) => a + b, 0);
  const pctOfLoss = (w) => (lossTotal > 0 ? Math.round((Math.abs(w) / lossTotal) * 100) : 0);
  const data = [
    { part: 'Roof', watts: roofW, percent: pctOfLoss(roofW), isGain: roofW < 0 },
    { part: 'Walls & Floor', watts: wallW, percent: pctOfLoss(wallW), isGain: wallW < 0 },
    { part: 'Doors & windows', watts: openingsW, percent: pctOfLoss(openingsW), isGain: openingsW < 0 },
  ];
  const colorFor = (d) => (d.isGain ? GAIN_COLOR : LOSS_COLORS[d.part]);
  const losses = data.filter((d) => !d.isGain);
  const gains = data.filter((d) => d.isGain);
  const biggest = [...losses].sort((a, b) => b.watts - a.watts)[0];

  return (
    <Panel
      className="h-full"
      title={<PanelTitle icon={IconFlame} text="Where Heat Escapes" />}
      action={<span className="text-sm text-slate-200 font-semibold">{Math.round(netW)} W net loss</span>}
    >
      <p className="text-xs text-slate-400 mb-3">
        How the lost heat splits across the envelope.{' '}
        {biggest && (
          <>
            <span className="font-medium" style={{ color: LOSS_COLORS[biggest.part] }}>
              {biggest.part}
            </span>{' '}
            leaks the most ({biggest.percent}%) — that's the first place to improve.
          </>
        )}{' '}
        {gains.length > 0 && (
          <>
            <span className="font-medium" style={{ color: GAIN_COLOR }}>
              {gains.map((g) => g.part).join(', ')}
            </span>{' '}
            {gains.length === 1 ? 'is' : 'are'} currently gaining heat from the sun, offsetting the rest.
          </>
        )}
      </p>
      <div className="grid grid-cols-3 gap-2 mb-3">
        {data.map((d) => (
          <div key={d.part} className="rounded-lg border border-panel-border bg-[#0d1224] px-3 py-2">
            <div className="text-[10px] uppercase tracking-wide text-slate-500 flex items-center gap-1">
              {d.part}
              {d.isGain && <IconSun className="w-2.5 h-2.5 text-accent-teal shrink-0" />}
            </div>
            <div className="text-lg font-semibold tabular-nums" style={{ color: colorFor(d) }}>
              {d.isGain ? '+' : ''}
              {Math.round(Math.abs(d.watts))} W
            </div>
            <div className="text-[9px] mt-0.5" style={{ color: colorFor(d) }}>
              {d.isGain ? 'gaining heat' : `${d.percent}% of loss`}
            </div>
            <div className="h-1 rounded-full bg-[#1a2138] mt-1.5 overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${d.percent}%`, backgroundColor: colorFor(d) }} />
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
            <ReferenceLine x={0} stroke="#3a4568" />
            <Tooltip
              cursor={{ fill: 'rgba(255,255,255,0.04)' }}
              contentStyle={{ background: '#12182b', border: '1px solid #26304f', fontSize: 12, borderRadius: 8 }}
              labelStyle={{ color: '#cbd5e1' }}
              itemStyle={{ color: '#e2e8f0' }}
              formatter={(v, _name, item) =>
                item.payload.isGain ? [`+${Math.abs(v)} W gained`, 'Solar heat gain'] : [`${v} W (${item.payload.percent}%)`, 'Heat loss']
              }
            />
            <Bar dataKey="watts" radius={[4, 4, 4, 4]} barSize={22}>
              {data.map((d) => (
                <Cell key={d.part} fill={colorFor(d)} />
              ))}
              <LabelList
                dataKey="percent"
                position="right"
                content={({ x, y, width, height, index }) => {
                  const d = data[index];
                  const label = d.isGain ? 'gain' : `${d.percent}%`;
                  return (
                    <text x={x + width + 6} y={y + height / 2} dy={4} fill="#cbd5e1" fontSize={11}>
                      {label}
                    </text>
                  );
                }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}
