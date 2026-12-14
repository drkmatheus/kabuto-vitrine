import KabutoMark from '@/components/art/KabutoMark';

type Props = {
  /** `dark` = para fundos claros; `light` = para fundos escuros. */
  tone?: 'light' | 'dark';
  className?: string;
};

/** Marca "Restaurante Kabuto": kanji 兜 do logo + nome em serifada. */
export default function Logo({ tone = 'light', className = '' }: Props) {
  const mark = tone === 'light' ? 'text-crimson-400' : 'text-crimson';
  const name = tone === 'light' ? 'text-onDark' : 'text-ink';
  const kicker = tone === 'light' ? 'text-onDarkMuted' : 'text-muted';

  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <KabutoMark className={`h-10 w-auto shrink-0 ${mark}`} />
      <span className="flex flex-col leading-none">
        <span className={`text-[0.625rem] font-semibold uppercase tracking-[0.32em] ${kicker}`}>Restaurante</span>
        <span className={`mt-1.5 font-display text-2xl font-bold uppercase tracking-[0.14em] ${name}`}>Kabuto</span>
      </span>
    </span>
  );
}
