import { LineChart, Line, BarChart, Bar, ResponsiveContainer, YAxis } from 'recharts';
import { EditableReadoutField } from '../common/Field';
import { useSimulation } from '../../context/SimulationContext';

function toChartData(series) {
  if (!series) return [];
  return series.hours.map((h, i) => ({ hour: h, value: series.values[i] }));
}

export default function AmbientConditions() {
  const { climate, climateOverride, setClimateOverrideField, hasClimateOverride, dateRange } = useSimulation();
  if (!climate) return null;
  const isLive = dateRange === 'live';

  const tempData = toChartData(climate.ambientTemp);
  const solarData = climate.solarFlux.hours.map((h, i) => ({
    hour: h,
    value: climate.solarFlux.values[i],
  }));

  return (
    <div>
      <p className="text-[11px] text-slate-500 mb-3">
        {hasClimateOverride
          ? 'Using your custom reading instead of the measured data.'
          : isLive
            ? "Today's 24-hour weather for the site (measured so far + forecast for the rest of the day). Tap a number if you have your own on-site reading."
            : 'Averages from the real past week you picked. Tap a number if you have your own on-site reading.'}
      </p>
      <div className="grid grid-cols-2 gap-2 mb-3">
        <EditableReadoutField
          label={isLive ? 'Avg Temp (today)' : 'Avg Temp (week)'}
          value={Number(climate.avgTemp.toFixed(1))}
          unit="°C"
          overrideValue={climateOverride.avgTemp}
          onOverrideChange={(v) => setClimateOverrideField('avgTemp', v)}
        />
        <EditableReadoutField
          label="Solar Irradiance"
          value={climate.solarIrradiance}
          unit="kWh/m²/y"
          step={10}
          overrideValue={climateOverride.solarIrradiance}
          onOverrideChange={(v) => setClimateOverrideField('solarIrradiance', v)}
        />
        <EditableReadoutField
          label="Wind Speed"
          value={climate.windSpeed}
          unit="m/s"
          overrideValue={climateOverride.windSpeed}
          onOverrideChange={(v) => setClimateOverrideField('windSpeed', v)}
        />
        <EditableReadoutField
          label="Cloud Cover"
          value={climate.cloudCover}
          unit="%"
          step={1}
          overrideValue={climateOverride.cloudCover}
          onOverrideChange={(v) => setClimateOverrideField('cloudCover', v)}
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <div className="text-[10px] text-slate-500 mb-1">Outside temp over the day</div>
          <div className="h-16 bg-[#0d1224] rounded border border-panel-border">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={tempData} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
                <YAxis hide domain={['dataMin - 2', 'dataMax + 2']} />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="#4f8bf2"
                  strokeWidth={1.5}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500 mb-1">Sunlight over the day</div>
          <div className="h-16 bg-[#0d1224] rounded border border-panel-border">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={solarData} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
                <YAxis hide />
                <Bar dataKey="value" fill="#e8a03f" radius={[1, 1, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
      <div className="flex justify-between text-[9px] text-slate-600 mt-1 px-0.5">
        <span>12am</span>
        <span>Time of day</span>
        <span>12am</span>
      </div>
    </div>
  );
}
