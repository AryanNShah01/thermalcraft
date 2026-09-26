import Panel from '../common/Panel';
import PanelTitle from '../common/PanelTitle';
import { IconSparkle } from '../common/Icons';

const IMPACT_STYLES = {
  high: { color: '#3fb6c4', label: 'High impact' },
  medium: { color: '#4f8bf2', label: 'Medium impact' },
  low: { color: '#8392ad', label: 'Low impact' },
};

export default function AiSummaryCard({ summary, error }) {
  const isAi = summary?.source === 'gemini';

  return (
    <Panel
      className="h-full"
      title={<PanelTitle icon={IconSparkle} text={isAi || !summary ? 'AI Summary' : 'Automated Summary'} />}
      action={
        summary && (
          <span className="text-[10px] text-slate-500">
            {isAi ? `Written by Gemini (${summary.model})` : 'Rule-based'}
          </span>
        )
      }
    >
      {error ? (
        <p className="text-xs text-accent-red">Couldn't load the summary: {error}</p>
      ) : !summary ? (
        <div className="space-y-2 animate-pulse">
          <div className="text-[11px] text-slate-500 mb-3">Analysing your design…</div>
          <div className="h-3 rounded bg-[#1a2138] w-full" />
          <div className="h-3 rounded bg-[#1a2138] w-11/12" />
          <div className="h-3 rounded bg-[#1a2138] w-4/5" />
          <div className="h-16 rounded bg-[#1a2138] w-full mt-4" />
          <div className="h-16 rounded bg-[#1a2138] w-full" />
        </div>
      ) : (
        <>
          <p className="text-[14px] leading-relaxed text-slate-200">{summary.summary}</p>

          <div className="mt-5 text-[10px] uppercase tracking-wider text-slate-500 mb-2">What to optimise next</div>
          <ol className="space-y-2">
            {summary.optimizations.map((o, i) => {
              const style = IMPACT_STYLES[o.impact] || IMPACT_STYLES.low;
              return (
                <li key={i} className="flex gap-3 rounded-lg border border-panel-border bg-[#0d1224] p-3">
                  <span className="w-5 h-5 shrink-0 rounded-full bg-accent-teal/15 text-accent-teal text-[11px] font-semibold flex items-center justify-center">
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-slate-100">{o.title}</span>
                      <span
                        className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full"
                        style={{ color: style.color, backgroundColor: `${style.color}1a` }}
                      >
                        {style.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">{o.detail}</p>
                  </div>
                </li>
              );
            })}
          </ol>

          {summary.note && <p className="text-[10px] text-slate-500 mt-3">{summary.note}</p>}
        </>
      )}
    </Panel>
  );
}
