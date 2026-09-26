import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, Cell } from 'recharts';
import Panel from '../common/Panel';
import PanelTitle from '../common/PanelTitle';
import { IconSun } from '../common/Icons';
import { useSimulation } from '../../context/SimulationContext';

const TICK = { fontSize: 11, fill: '#8392ad' };

export default function SolarEnergyCard() {
  const { result } = useSimulation();
  if (!result) return null;

  const data = result.solarEnergy.hours.map((h, i) => ({
    hour: h,
    kwh: result.solarEnergy.valuesKwh[i],
  }));
  const maxKwh = Math.max(...data.map((d) => d.kwh));
  const peak = data.find((d) => d.kwh === maxKwh);
  const sunHours = data.filter((d) => d.kwh > 0).length;

  return (
    <Panel
      className="h-full"
      title={<PanelTitle icon={IconSun} text="Sunlight Captured Today" />}
      action={<span className="text-sm text-accent-orange font-semibold">{result.totalSolarKwh} kWh total</span>}
    >
      <p className="text-xs text-slate-400 mb-3">
        Free heat your walls and roof soak up from the sun, hour by hour.
        {peak && maxKwh > 0 && (
          <>
            {' '}
            It peaks around <span className="text-accent-orange font-medium">{String(peak.hour).padStart(2, '0')}:00</span>, with
            useful sun for about {sunHours} hours.
          </>
        )}
      </p>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 18, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1a2138" vertical={false} />
            <XAxis
              dataKey="hour"
              tick={TICK}
              tickLine={false}
              axisLine={{ stroke: '#26304f' }}
              interval={2}
              label={{ value: 'Hour of day', position: 'insideBottom', offset: -10, fill: '#64748b', fontSize: 11 }}
            />
            <YAxis
              tick={TICK}
              tickLine={false}
              axisLine={{ stroke: '#26304f' }}
              label={{ value: 'kWh', angle: -90, position: 'insideLeft', fill: '#64748b', fontSize: 11 }}
            />
            <Tooltip
              cursor={{ fill: 'rgba(255,255,255,0.04)' }}
              contentStyle={{ background: '#12182b', border: '1px solid #26304f', fontSize: 12, borderRadius: 8 }}
              labelStyle={{ color: '#cbd5e1' }}
              itemStyle={{ color: '#e2e8f0' }}
              formatter={(v) => [`${v} kWh`, 'Solar energy']}
              labelFormatter={(h) => `${String(h).padStart(2, '0')}:00`}
            />
            <Bar dataKey="kwh" radius={[3, 3, 0, 0]}>
              {data.map((d, i) => (
                <Cell key={i} fill={d.kwh === maxKwh && maxKwh > 0 ? '#e8a03f' : '#3a4a78'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}
