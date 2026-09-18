// Native `title=` tooltips are tiny, slow to appear, and easy to miss
// entirely — this renders a real, always-legible tooltip instead.
export default function Tooltip({ text, children, position = 'top', className = 'inline-flex' }) {
  const positionClass =
    position === 'bottom'
      ? 'top-full mt-1.5'
      : 'bottom-full mb-1.5';

  return (
    <span className={`relative group/tooltip ${className}`}>
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none absolute left-1/2 -translate-x-1/2 ${positionClass} z-50
          w-max max-w-[240px] text-center whitespace-normal
          bg-[#0a0e1a] border border-panel-border text-slate-100 text-[11px] leading-snug
          rounded-md px-2.5 py-1.5 shadow-xl
          opacity-0 scale-95 group-hover/tooltip:opacity-100 group-hover/tooltip:scale-100
          transition-all duration-100`}
      >
        {text}
      </span>
    </span>
  );
}
