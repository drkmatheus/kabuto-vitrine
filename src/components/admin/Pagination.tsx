import { ChevronLeft, ChevronRight } from 'lucide-react';

type Props = {
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
};

const button =
  'inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-paper text-ink transition-colors hover:bg-cream-100 disabled:cursor-not-allowed disabled:opacity-40';

export default function Pagination({ page, pageCount, onChange }: Props) {
  if (pageCount <= 1) return null;

  return (
    <nav aria-label="Paginação" className="mt-6 flex items-center justify-center gap-3">
      <button type="button" className={button} onClick={() => onChange(page - 1)} disabled={page <= 1} aria-label="Página anterior">
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>
      <p className="min-w-28 text-center text-sm text-muted" aria-current="page">
        Página {page} de {pageCount}
      </p>
      <button type="button" className={button} onClick={() => onChange(page + 1)} disabled={page >= pageCount} aria-label="Próxima página">
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </nav>
  );
}
