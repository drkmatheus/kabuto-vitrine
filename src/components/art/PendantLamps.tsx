/** Luminárias decorativas da faixa "Qualidade em cada detalhe". */
export default function PendantLamps({ className = '' }: { className?: string }) {
  const lamps = [
    { x: 70, y: 110, r: 30 },
    { x: 180, y: 80, r: 38 },
    { x: 290, y: 125, r: 28 },
  ];

  return (
    <svg
      viewBox="0 0 360 260"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id="pl-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#F2C879" stopOpacity="0.55" />
          <stop offset="1" stopColor="#F2C879" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="pl-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3A2A1D" />
          <stop offset="1" stopColor="#1A120D" />
        </linearGradient>
      </defs>
      <rect width="360" height="260" fill="url(#pl-bg)" />
      {lamps.map(({ x, y, r }) => (
        <g key={x}>
          <circle cx={x} cy={y + 16} r={r * 2.6} fill="url(#pl-glow)" />
          <line x1={x} y1="0" x2={x} y2={y - r * 0.6} stroke="#D9B26A" strokeWidth="1.5" opacity="0.7" />
          <path d={`M${x - r} ${y + 8} Q ${x} ${y - r} ${x + r} ${y + 8} Z`} fill="#D9B26A" />
          <ellipse cx={x} cy={y + 8} rx={r} ry="5" fill="#F6E3B1" />
        </g>
      ))}
      <rect x="0" y="214" width="360" height="46" fill="#120B07" opacity="0.7" />
      <rect x="30" y="196" width="300" height="10" rx="5" fill="#4A3524" />
      {[60, 130, 200, 270].map((x) => (
        <circle key={x} cx={x} cy="190" r="8" fill="#F2C879" opacity="0.5" />
      ))}
    </svg>
  );
}
