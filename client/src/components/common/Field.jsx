import Tooltip from './Tooltip';

export function FieldLabel({ children, action }) {
  return (
    <div className="flex items-center justify-between mb-1.5">
      <span className="text-[11px] text-slate-400">{children}</span>
      {action}
    </div>
  );
}

export function Select({ value, onChange, options, ...rest }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full bg-[#0d1224] border border-panel-border rounded px-2.5 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-accent-blue"
      {...rest}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

export function ReadoutField({ label, value, unit }) {
  return (
    <div className="bg-[#0d1224] border border-panel-border rounded px-2.5 py-1.5">
      <div className="text-[10px] text-slate-500 uppercase tracking-wide">{label}</div>
      <div className="text-sm text-slate-100 font-medium tabular-nums">
        {value}
        {unit && <span className="text-slate-400 text-xs ml-0.5">{unit}</span>}
      </div>
    </div>
  );
}

/**
 * Like ReadoutField, but the value can be overridden with a live user-typed
 * reading. `value` is the live/derived value shown when not overridden;
 * `overrideValue` (number|null) is the current user override, if any.
 */
export function EditableReadoutField({ label, value, unit, overrideValue, onOverrideChange, step = 0.1 }) {
  const isOverridden = overrideValue !== null && overrideValue !== undefined;
  const displayValue = isOverridden ? overrideValue : value;

  return (
    <div
      className={`bg-[#0d1224] border rounded px-2.5 py-1.5 ${
        isOverridden ? 'border-accent-teal/60' : 'border-panel-border'
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="text-[10px] text-slate-500 uppercase tracking-wide">{label}</span>
        {isOverridden ? (
          <Tooltip text="Reset to the live reading">
            <button
              type="button"
              onClick={() => onOverrideChange(null)}
              className="text-[9px] text-accent-teal hover:text-accent-blue leading-none"
            >
              ↺ live
            </button>
          </Tooltip>
        ) : (
          <span className="text-[9px] text-slate-600 leading-none">editable</span>
        )}
      </div>
      <div className="flex items-center gap-0.5">
        <input
          type="number"
          step={step}
          value={displayValue ?? ''}
          onChange={(e) => {
            const raw = e.target.value;
            onOverrideChange(raw === '' ? null : Number(raw));
          }}
          className="w-full bg-transparent text-sm text-slate-100 font-medium tabular-nums focus:outline-none focus:text-accent-teal"
        />
        {unit && <span className="text-slate-400 text-xs whitespace-nowrap">{unit}</span>}
      </div>
    </div>
  );
}
