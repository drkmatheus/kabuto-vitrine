import { Link } from 'react-router-dom';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { buttonStyles } from '@/components/ui/buttonStyles';

export default function NotFoundPage() {
  useDocumentTitle('Página não encontrada');

  return (
    <section className="mx-auto max-w-page px-4 py-20 text-center sm:px-6">
      <p className="text-sm font-semibold uppercase tracking-[0.25em] text-crimson-700">Erro 404</p>
      <h1 className="mt-3 font-display text-4xl font-semibold text-ink">Página não encontrada</h1>
      <p className="mx-auto mt-4 max-w-md text-muted">
        O endereço pode estar incorreto ou a página foi removida. Que tal voltar ao início ou ver o
        cardápio?
      </p>
      <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <Link to="/" className={buttonStyles('dark')}>
          Voltar ao início
        </Link>
        <Link to="/cardapio" className={buttonStyles('outline')}>
          Ver o cardápio
        </Link>
      </div>
    </section>
  );
}
