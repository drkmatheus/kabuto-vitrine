import type { Category } from '@/domain/catalog';

type Props = {
  categories: Category[];
  /** Id da categoria ativa; vazio = todas. */
  value: string;
  onChange: (categoryId: string) => void;
};

const pill =
  'inline-flex min-h-11 items-center rounded-full px-5 py-2 text-sm font-semibold transition-colors';
const active = 'bg-crimson text-paper';
const idle = 'bg-cream-100 text-ink hover:bg-line';

/**
 * Filtro por categoria (T15/T16). São botões de alternância (`aria-pressed`),
 * com o rótulo sempre visível: o estado ativo não depende só da cor.
 */
export default function CategoryTabs({ categories, value, onChange }: Props) {
  return (
    <div role="group" aria-label="Filtrar por categoria" className="flex flex-wrap justify-center gap-2">
      <button
        type="button"
        aria-pressed={value === ''}
        onClick={() => onChange('')}
        className={`${pill} ${value === '' ? active : idle}`}
      >
        Todos
      </button>
      {categories.map((category) => (
        <button
          key={category.id}
          type="button"
          aria-pressed={value === category.id}
          onClick={() => onChange(category.id)}
          className={`${pill} ${value === category.id ? active : idle}`}
        >
          {category.name}
        </button>
      ))}
    </div>
  );
}
