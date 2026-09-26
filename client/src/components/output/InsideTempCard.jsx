import {
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  Legend,
  ReferenceArea,
} from 'recharts';
import Panel from '../common/Panel';
import PanelTitle from '../common/PanelTitle';
import { IconThermometer } from '../common/Icons';
import { useSimulation } from '../../context/SimulationContext';

const TICK = { fontSize: 11, fill: '#8392ad' };
const COMFORT_MIN = 18;
const COMFORT_MAX = 24;

function Stat({ label, value, color }) {
  return (
    <div className="rounded-lg border border-panel-border bg-[#0d1224] px-3 py-2">
      <div className="text-[10px] uppercase tracking-wide text-slate-500">{label}</div>
      <div className="text-lg font-semibold tabular-nums" style={{ color }}>
        {value}
      </div>
    </div>
  );
}

export default function InsideTempCard() {
  const { result } = useSimulation();
  if (!result) return null;

  const data = result.insideTemp.hours.map((h, i) => ({
    hour: h,
    inside: result.insideTemp.values[i],
    outside: result.ambientTemp.values[i],
    gap: [result.ambientTemp.values[i], result.insideTemp.values[i]],
  }));
  const inside = result.insideTemp.values;
  const fmt = (n) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}°C`;
  const minIn = Math.min(...inside);
  const maxIn = Math.max(...inside);
  const minOut = Math.min(...result.ambientTemp.values);
  const swingIn = maxIn - minIn;
  const swingOut = Math.max(...result.ambientTemp.values) - minOut;

  return (
    <Panel title={<PanelTitle icon={IconThermometer} text="Temperature Through the Day" />}>
      <p className="text-xs text-slate-400 mb-3 max-w-3xl">
        The orange line is the air inside your shelter; the dashed blue line is the air outside. The shaded gap
        between them is the warmth your design holds on to, and the green band is the 18–24°C comfort zone.
      </p>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
        <Stat label="Coldest inside" value={fmt(minIn)} color="#e8a03f" />
        <Stat label="Warmest inside" value={fmt(maxIn)} color="#e8a03f" />
        <Stat label="Coldest outside" value={fmt(minOut)} color="#4f8bf2" />
        <Stat
          label="Daily swing inside vs out"
          value={`${swingIn.toFixed(1)}° vs ${swingOut.toFixed(1)}°`}
          color="#3fb6c4"
        />
      </div>
      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 16, bottom: 18, left: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1a2138" />
            <ReferenceArea
              y1={COMFORT_MIN}
              y2={COMFORT_MAX}
              ifOverflow="extendDomain"
              fill="#3fae5e"
              fillOpacity={0.1}
              stroke="#3fae5e"
              strokeOpacity={0.3}
              label={{ value: 'Comfort zone', position: 'insideTopRight', fill: '#5fc27e', fontSize: 11 }}
            />
            <XAxis
              dataKey="hour"
              tick={TICK}
              tickLine={false}
              axisLine={{ stroke: '#26304f' }}
              tickFormatter={(h) => `${String(h).padStart(2, '0')}:00`}
              interval={2}
              label={{ value: 'Hour of day', position: 'insideBottom', offset: -10, fill: '#64748b', fontSize: 11 }}
            />
            <YAxis
              tick={TICK}
              tickLine={false}
              axisLine={{ stroke: '#26304f' }}
              unit="°"
              label={{ value: 'Temperature (°C)', angle: -90, position: 'insideLeft', fill: '#64748b', fontSize: 11 }}
            />
            <Tooltip
              contentStyle={{ background: '#12182b', border: '1px solid #26304f', fontSize: 12, borderRadius: 8 }}
              labelStyle={{ color: '#cbd5e1' }}
              labelFormatter={(h) => `${String(h).padStart(2, '0')}:00`}
              formatter={(v, name) => [`${Number(v).toFixed(1)}°C`, name]}
            />
            <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} verticalAlign="top" height={28} />
            <Area dataKey="gap" stroke="none" fill="#e8a03f" fillOpacity={0.1} legendType="none" tooltipType="none" />
            <Line type="monotone" dataKey="inside" name="Inside" stroke="#e8a03f" strokeWidth={2.5} dot={false} />
            <Line
              type="monotone"
              dataKey="outside"
              name="Outside"
              stroke="#4f8bf2"
              strokeWidth={2.5}
              dot={false}
              strokeDasharray="5 4"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}
