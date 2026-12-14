/** Lanternas decorativas da faixa "Qualidade em cada detalhe". */
export default function HangingLanterns({ className = '' }: { className?: string }) {
  // x = centro, y = centro do corpo, r = altura/2 da lanterna.
  const lanterns = [
    { x: 70, y: 118, r: 30 },
    { x: 180, y: 96, r: 38 },
    { x: 290, y: 132, r: 28 },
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
        <radialGradient id="hl-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#FF6A3D" stopOpacity="0.5" />
          <stop offset="1" stopColor="#FF6A3D" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="hl-body" cx="50%" cy="40%" r="65%">
          <stop offset="0" stopColor="#FF5A3F" />
          <stop offset="1" stopColor="#C4141A" />
        </radialGradient>
        <linearGradient id="hl-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#271D1D" />
          <stop offset="1" stopColor="#0B0909" />
        </linearGradient>
      </defs>
      <rect width="360" height="260" fill="url(#hl-bg)" />
      {lanterns.map(({ x, y, r }) => {
        const rx = r * 0.82;
        const cap = rx * 0.5;
        return (
          <g key={x}>
            <circle cx={x} cy={y} r={r * 2.4} fill="url(#hl-glow)" />
            <line x1={x} y1="0" x2={x} y2={y - r - 6} stroke="#F8F3EE" strokeOpacity="0.45" strokeWidth="1.5" />
            <rect x={x - cap} y={y - r - 7} width={cap * 2} height="8" rx="2" fill="#0B0909" />
            <ellipse cx={x} cy={y} rx={rx} ry={r} fill="url(#hl-body)" />
            {/* nervuras horizontais do papel */}
            {[-0.55, -0.18, 0.18, 0.55].map((k) => {
              const half = rx * Math.sqrt(1 - k * k);
              return (
                <path
                  key={k}
                  d={`M${x - half} ${y + k * r}Q${x} ${y + k * r + 7} ${x + half} ${y + k * r}`}
                  fill="none"
                  stroke="#7E0C12"
                  strokeOpacity="0.55"
                  strokeWidth="1.2"
                />
              );
            })}
            <rect x={x - cap} y={y + r - 1} width={cap * 2} height="8" rx="2" fill="#0B0909" />
            <line x1={x} y1={y + r + 7} x2={x} y2={y + r + 20} stroke="#D4161B" strokeWidth="2" />
          </g>
        );
      })}
      <rect x="0" y="214" width="360" height="46" fill="#050404" opacity="0.8" />
      <rect x="30" y="198" width="300" height="9" rx="4.5" fill="#3A2B2B" />
      {[60, 130, 200, 270].map((x) => (
        <circle key={x} cx={x} cy="190" r="8" fill="#FF8A5B" opacity="0.35" />
      ))}
    </svg>
  );
}
