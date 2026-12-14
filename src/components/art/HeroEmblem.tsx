import { KANJI_PATH, KANJI_VIEW_BOX } from './kabutoKanji';

/** Folhas da mureta (x da base, altura, inclinação). */
const BLADES: [number, number, number][] = [
  [118, 64, -10],
  [150, 96, -4],
  [184, 76, 6],
  [226, 104, -2],
  [268, 82, 8],
  [310, 100, 3],
  [352, 70, -7],
  [392, 90, 9],
];

/**
 * Ilustração decorativa do hero: a parede vermelha da fachada com o kanji do logo,
 * a mureta e as plantas da entrada. Não carrega informação.
 */
export default function HeroEmblem({ className = '' }: { className?: string }) {
  const kanjiHeight = 190;
  const kanjiWidth = (kanjiHeight * KANJI_VIEW_BOX.width) / KANJI_VIEW_BOX.height;

  return (
    <svg viewBox="0 0 520 520" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="he-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#F72A2F" stopOpacity="0.3" />
          <stop offset="1" stopColor="#F72A2F" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="he-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E0242A" />
          <stop offset="1" stopColor="#B5121A" />
        </linearGradient>
      </defs>

      <circle cx="260" cy="270" r="256" fill="url(#he-glow)" />
      <ellipse cx="268" cy="488" rx="190" ry="14" fill="#000" opacity="0.5" />

      {/* parede vermelha com moldura preta e friso claro */}
      <rect x="92" y="44" width="336" height="404" rx="14" fill="#0B0909" />
      <rect x="104" y="56" width="312" height="380" rx="8" fill="url(#he-wall)" />
      <rect x="116" y="68" width="288" height="356" rx="4" fill="none" stroke="#F8F3EE" strokeOpacity="0.35" strokeWidth="1.5" />

      {/* kanji do logo, em preto como na fachada */}
      <svg
        x={260 - kanjiWidth / 2}
        y="112"
        width={kanjiWidth}
        height={kanjiHeight}
        viewBox={`0 0 ${KANJI_VIEW_BOX.width} ${KANJI_VIEW_BOX.height}`}
      >
        <path fillRule="evenodd" d={KANJI_PATH} fill="#0B0909" />
      </svg>

      {/* plantas atrás da mureta */}
      {BLADES.map(([x, h, tilt], i) => (
        <path
          key={x}
          d="M-11 0C-14-34-6-70 0-100C6-70 14-34 11 0Z"
          transform={`translate(${x} 452) rotate(${tilt}) scale(1 ${h / 100})`}
          fill={i % 2 === 0 ? '#3E8A3B' : '#2B5A21'}
        />
      ))}

      {/* mureta */}
      <rect x="82" y="446" width="356" height="30" rx="5" fill="#E9DFC9" />
      <rect x="82" y="446" width="356" height="7" rx="3" fill="#FBF7F0" />
    </svg>
  );
}
