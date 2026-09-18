export default function StepAccordion({ step, Icon, title, summary, isOpen, onToggle, children, badge }) {
  return (
    <section className="bg-panel border border-panel-border rounded-lg shadow-panel overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center gap-3 px-3.5 py-3 text-left hover:bg-white/[0.02] transition-colors"
      >
        <span
          className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center border ${
            isOpen
              ? 'bg-accent-blue/20 border-accent-blue text-accent-blue'
              : 'bg-[#0d1224] border-panel-border text-slate-500'
          }`}
        >
          {Icon ? <Icon className="w-3.5 h-3.5" /> : <span className="text-xs font-bold">{step}</span>}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-100">{title}</h2>
            {badge}
          </div>
          {!isOpen && summary && <p className="text-[11px] text-slate-500 truncate mt-0.5">{summary}</p>}
        </div>
        <svg
          className={`shrink-0 w-4 h-4 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          viewBox="0 0 20 20"
          fill="currentColor"
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </button>
      {isOpen && <div className="px-3.5 pb-3.5 pt-0.5 border-t border-panel-border">{children}</div>}
    </section>
  );
}
