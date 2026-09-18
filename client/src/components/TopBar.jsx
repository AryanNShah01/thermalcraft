export default function TopBar() {
  return (
    <header className="h-14 shrink-0 border-b border-panel-border bg-panel flex items-center justify-between px-5">
      <div className="flex items-center gap-2.5">
        <div className="w-7 h-7 rounded bg-gradient-to-br from-accent-blue to-accent-teal flex items-center justify-center text-xs font-bold">
          TC
        </div>
        <div>
          <h1 className="text-sm font-semibold text-slate-100 leading-none">
            ThermalCraft
          </h1>
          <p className="text-[10px] text-slate-500 leading-none mt-0.5">
            High Altitude Shelter Model — passive thermal design studio
          </p>
        </div>
      </div>

      <span className="text-xs text-slate-500 font-semibold tracking-widest">SIH 2026</span>
    </header>
  );
}
