export default function PanelTitle({ icon: Icon, text }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon className="w-3.5 h-3.5 text-accent-blue shrink-0" />
      {text}
    </span>
  );
}
