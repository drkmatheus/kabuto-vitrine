/** Ilustração decorativa do hero (prato visto de cima). Não carrega informação. */
export default function HeroPlate({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 520 520" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="hp-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#D9B26A" stopOpacity="0.28" />
          <stop offset="1" stopColor="#D9B26A" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hp-rim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FBF7F0" />
          <stop offset="1" stopColor="#C9BDAA" />
        </linearGradient>
        <radialGradient id="hp-meat" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#A5502F" />
          <stop offset="1" stopColor="#5E2616" />
        </radialGradient>
      </defs>
      <circle cx="260" cy="260" r="250" fill="url(#hp-glow)" />
      <ellipse cx="270" cy="290" rx="214" ry="198" fill="#000" opacity="0.4" />
      <circle cx="260" cy="260" r="200" fill="url(#hp-rim)" />
      <circle cx="260" cy="260" r="168" fill="#F7F2EA" />
      <circle cx="260" cy="260" r="162" fill="none" stroke="#E6DDCF" strokeWidth="2" />
      {/* carne */}
      <path
        d="M130 250c-6-62 70-98 142-84 58 12 100 58 78 112-20 50-90 72-150 58-48-12-66-44-70-86Z"
        fill="url(#hp-meat)"
      />
      <path d="M170 215c30-24 84-26 118 2" stroke="#2E140D" strokeWidth="9" strokeLinecap="round" opacity="0.6" fill="none" />
      <path d="M160 258c36-20 100-22 150 6" stroke="#2E140D" strokeWidth="9" strokeLinecap="round" opacity="0.6" fill="none" />
      <path d="M176 298c34-14 84-12 122 8" stroke="#2E140D" strokeWidth="9" strokeLinecap="round" opacity="0.6" fill="none" />
      <ellipse cx="215" cy="205" rx="40" ry="14" fill="#C77A55" opacity="0.5" transform="rotate(-18 215 205)" />
      {/* tomates */}
      <circle cx="338" cy="336" r="26" fill="#C7372A" />
      <circle cx="330" cy="328" r="8" fill="#E8654F" opacity="0.8" />
      <circle cx="372" cy="296" r="21" fill="#D9482F" />
      <circle cx="302" cy="372" r="17" fill="#B22E22" />
      {/* folhas */}
      {[
        [150, 330, 40],
        [182, 352, 70],
        [128, 292, 10],
        [216, 366, 100],
        [368, 212, -30],
      ].map(([x, y, r]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${r})`}>
          <path d="M0-30C20-14 20 14 0 30-20 14-20-14 0-30Z" fill="#4C8F42" />
          <path d="M0-24V26" stroke="#2A5C27" strokeWidth="2" />
        </g>
      ))}
      {/* molho */}
      <circle cx="388" cy="252" r="7" fill="#3C1E12" />
      <circle cx="404" cy="270" r="5" fill="#3C1E12" />
      <circle cx="238" cy="150" r="6" fill="#3C1E12" />
    </svg>
  );
}
