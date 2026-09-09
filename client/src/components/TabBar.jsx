const TABS = [
  { value: 'design', label: 'Design Studio' },
  { value: 'compare', label: 'Compare & History' },
];

export default function TabBar({ active, onChange }) {
  return (
    <div className="shrink-0 border-b border-panel-border bg-panel px-3 pt-2 flex gap-1">
      {TABS.map((tab) => (
        <button
          key={tab.value}
          onClick={() => onChange(tab.value)}
          className={`px-4 py-2 text-xs font-semibold rounded-t-md border border-b-0 transition-colors ${
            active === tab.value
              ? 'bg-base text-slate-100 border-panel-border'
              : 'bg-transparent text-slate-500 border-transparent hover:text-slate-300'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
