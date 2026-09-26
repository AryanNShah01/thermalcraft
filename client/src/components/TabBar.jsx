import { IconCube, IconThermometer, IconSearch } from './common/Icons';

const TABS = [
  { value: 'design', label: 'Design Studio', Icon: IconCube },
  { value: 'results', label: 'Results', Icon: IconThermometer, needsResult: true },
  { value: 'compare', label: 'Compare & History', Icon: IconSearch },
];

export default function TabBar({ active, onChange, resultsReady }) {
  return (
    <nav className="shrink-0 border-b border-panel-border bg-panel px-4 flex gap-1">
      {TABS.map(({ value, label, Icon, needsResult }) => {
        const disabled = needsResult && !resultsReady;
        const isActive = active === value;
        return (
          <button
            key={value}
            onClick={() => !disabled && onChange(value)}
            disabled={disabled}
            className={`relative flex items-center gap-2 px-4 py-3 text-xs font-semibold transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
              isActive ? 'text-slate-100' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-accent-teal' : ''}`} />
            {label}
            <span
              className={`absolute left-3 right-3 -bottom-px h-0.5 rounded-full transition-colors ${
                isActive ? 'bg-gradient-to-r from-accent-blue to-accent-teal' : 'bg-transparent'
              }`}
            />
          </button>
        );
      })}
    </nav>
  );
}
