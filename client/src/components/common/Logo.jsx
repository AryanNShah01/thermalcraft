// Brand mark: a stylized shelter silhouette against a mountain skyline with
// a sun, standing in for "passive solar shelter in a high-altitude terrain"
// instead of a generic initials badge.
export default function Logo({ className = 'w-8 h-8' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="tc-logo-grad" x1="2" y1="4" x2="30" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#4f8bf2" />
          <stop offset="1" stopColor="#3fb6c4" />
        </linearGradient>
      </defs>
      <rect x="0.75" y="0.75" width="30.5" height="30.5" rx="8" fill="url(#tc-logo-grad)" fillOpacity="0.12" />
      <rect x="0.75" y="0.75" width="30.5" height="30.5" rx="8" stroke="url(#tc-logo-grad)" strokeWidth="1.1" />
      <circle cx="22.5" cy="10" r="2.1" fill="url(#tc-logo-grad)" />
      <path
        d="M6.5 22.5L14 10.5l3 4.5 2.3-3.2L25.5 22.5H6.5z"
        fill="url(#tc-logo-grad)"
        fillOpacity="0.28"
        stroke="url(#tc-logo-grad)"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path d="M11.2 22.5L14.6 17l3 5.5" stroke="#0b0f1d" strokeOpacity="0.35" strokeWidth="1.1" strokeLinejoin="round" fill="none" />
    </svg>
  );
}
