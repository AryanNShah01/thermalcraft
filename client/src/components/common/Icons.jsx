// Small, consistent line-icon set (24x24, currentColor stroke) used across
// the dashboard instead of emoji, which render inconsistently across OSes
// and read as informal/unpolished next to an otherwise technical UI.
const base = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  viewBox: '0 0 24 24',
};

export function IconCalendar(props) {
  return (
    <svg {...base} {...props}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M3.5 9.5h17M8 3v3.5M16 3v3.5" />
    </svg>
  );
}

export function IconCloudSun(props) {
  return (
    <svg {...base} {...props}>
      <path d="M9.5 10.5a3.5 3.5 0 116.6 1.6h.4a3.5 3.5 0 010 7H8a4 4 0 01-.6-7.95" />
      <circle cx="8" cy="6" r="2.2" />
      <path d="M8 2.2v1M4.2 6H3M5.1 3.1l.7.7" />
    </svg>
  );
}

export function IconRuler(props) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="8" width="18" height="8" rx="1.5" transform="rotate(-8 12 12)" />
      <path d="M7.2 9.3l.6 2M11 8.7l.6 2M14.8 8.1l.6 2" />
    </svg>
  );
}

export function IconDoor(props) {
  return (
    <svg {...base} {...props}>
      <rect x="5" y="3" width="14" height="18" rx="1" />
      <circle cx="14.5" cy="12" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconLayers(props) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3l8.5 4.5L12 12 3.5 7.5 12 3z" />
      <path d="M3.5 12l8.5 4.5 8.5-4.5M3.5 16.5L12 21l8.5-4.5" />
    </svg>
  );
}

export function IconThermometer(props) {
  return (
    <svg {...base} {...props}>
      <path d="M12 14.5V5a2 2 0 10-4 0v9.5a4 4 0 104 0z" />
      <circle cx="10" cy="16.5" r="1.3" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconSun(props) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" />
    </svg>
  );
}

export function IconFlame(props) {
  return (
    <svg {...base} {...props}>
      <path d="M12 21a6 6 0 006-6c0-3-2-4.5-2.5-7-1 1.5-1.8 2-1.8 2C14 6 12.5 3 10.5 2c.5 3-1 4.5-2.3 6.3C7 9.8 6 11.5 6 14a6 6 0 006 7z" />
      <path d="M12 21a3 3 0 003-3c0-1.6-1-2.4-1.4-3.6-.5.7-1 1-1 1-.3-1.2-1-2-1.8-2.5.2 1.4-.5 2-1.1 2.8-.6.8-1.2 1.5-1.2 2.7a3 3 0 003.5 2.6z" />
    </svg>
  );
}

export function IconTrophy(props) {
  return (
    <svg {...base} {...props}>
      <path d="M7 4h10v5a5 5 0 01-10 0V4z" />
      <path d="M7 5H4a3 3 0 003 3M17 5h3a3 3 0 01-3 3" />
      <path d="M12 14v3M9 21h6M9.5 21c0-2 .8-2.5 1-4h3c.2 1.5 1 2 1 4" />
    </svg>
  );
}

export function IconSearch(props) {
  return (
    <svg {...base} {...props}>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M20 20l-4.8-4.8" />
    </svg>
  );
}

export function IconClipboard(props) {
  return (
    <svg {...base} {...props}>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <rect x="9" y="2.3" width="6" height="3.4" rx="1" />
      <path d="M8.5 11h7M8.5 14.5h7M8.5 18h4.5" />
    </svg>
  );
}

export function IconHome(props) {
  return (
    <svg {...base} {...props}>
      <path d="M4 11.5L12 4l8 7.5" />
      <path d="M6 10v10h12V10" />
      <path d="M10 20v-5h4v5" />
    </svg>
  );
}

export function IconDome(props) {
  return (
    <svg {...base} {...props}>
      <path d="M3.5 19.5a8.5 5 0 0117 0" />
      <path d="M2.5 19.5h19" />
    </svg>
  );
}

export function IconVault(props) {
  return (
    <svg {...base} {...props}>
      <path d="M3.5 19.5V10.5L15 4l5.5 3v12.5" />
      <path d="M2.5 19.5h19M9 19.5V10.2" />
    </svg>
  );
}

export function IconPlay(props) {
  return (
    <svg {...base} fill="currentColor" stroke="none" viewBox="0 0 24 24" {...props}>
      <path d="M7 4.5v15l13-7.5-13-7.5z" />
    </svg>
  );
}

export function IconAlert(props) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3.3L21.5 20H2.5L12 3.3z" />
      <path d="M12 10v4.5" />
      <circle cx="12" cy="17.3" r="0.15" fill="currentColor" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function IconCheck(props) {
  return (
    <svg {...base} {...props}>
      <path d="M4.5 12.5l5 5 10-11" />
    </svg>
  );
}

export function IconCube(props) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3z" />
      <path d="M4 7.6L12 12l8-4.4M12 12v9" />
    </svg>
  );
}

export function IconSparkle(props) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
      <path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z" />
    </svg>
  );
}

export function IconArrowLeft(props) {
  return (
    <svg {...base} {...props}>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
  );
}

export function IconInfo(props) {
  return (
    <svg {...base} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5" />
      <circle cx="12" cy="7.8" r="0.2" fill="currentColor" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}
