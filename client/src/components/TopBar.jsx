import Logo from './common/Logo';

export default function TopBar() {
  return (
    <header className="h-16 shrink-0 border-b border-panel-border bg-panel flex items-center justify-between px-6">
      <div className="flex items-center gap-3">
        <Logo className="w-9 h-9 shrink-0" />
        <div>
          <h1 className="text-[15px] font-semibold text-slate-100 leading-none tracking-tight">
            ThermalCraft
          </h1>
          <p className="text-[11px] text-slate-500 leading-none mt-1.5">
            Passive thermal design studio for high-altitude shelters
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <span className="w-1.5 h-1.5 rounded-full bg-accent-teal" />
        <span className="text-[10px] text-slate-400 font-medium px-2.5 py-1 rounded-full border border-panel-border bg-[#0d1224] tracking-wide">
          Smart India Hackathon 2026
        </span>
      </div>
    </header>
  );
}
