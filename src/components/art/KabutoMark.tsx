import { KANJI_PATH, KANJI_VIEW_BOX } from './kabutoKanji';

/** Kanji 兜 do logo. Herda a cor do texto (`currentColor`); decorativo, o nome vem do texto ao lado. */
export default function KabutoMark({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${KANJI_VIEW_BOX.width} ${KANJI_VIEW_BOX.height}`}
      className={className}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path fillRule="evenodd" d={KANJI_PATH} />
    </svg>
  );
}
