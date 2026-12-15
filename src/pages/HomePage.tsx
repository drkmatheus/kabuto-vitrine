import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { site } from '@/config/site';
import type { Product } from '@/domain/catalog';
import { featuredProducts, findCategory } from '@/domain/catalogQuery';
import { usePublicCatalog } from '@/lib/publicCatalog';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import HangingLanterns from '@/components/art/HangingLanterns';
import HeroEmblem from '@/components/art/HeroEmblem';
import { CatalogError, CatalogSkeleton } from '@/components/catalog/CatalogStates';
import ProductCard from '@/components/catalog/ProductCard';
import ProductDetailDialog from '@/components/catalog/ProductDetailDialog';
import { buttonStyles } from '@/components/ui/buttonStyles';

export default function HomePage() {
  useDocumentTitle(null);
  const { state, reload } = usePublicCatalog();
  const [selected, setSelected] = useState<Product | null>(null);

  const featured = state.status === 'ready' ? featuredProducts(state.catalog, 3) : [];
  // Sem destaques cadastrados a seção inteira some, em vez de mostrar um espaço vazio.
  const showFeatured = state.status !== 'ready' || featured.length > 0;

  return (
    <>
      <section aria-labelledby="hero-titulo" className="on-dark relative overflow-hidden bg-night text-onDark">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_75%_40%,rgba(212,22,27,0.22),transparent_60%)]"
        />
        <div className="relative mx-auto grid max-w-page items-center gap-10 px-4 pb-28 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-2 lg:pb-36 lg:pt-20">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-crimson-400">{site.name}</p>
            <h1
              id="hero-titulo"
              className="mt-4 font-display text-4xl font-semibold leading-[1.1] sm:text-5xl lg:text-6xl"
            >
              Culinária japonesa feita com cuidado
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-onDarkMuted sm:text-lg">
              Ingredientes selecionados, preparo atencioso e o sabor do Japão em cada prato.
            </p>
            <Link to="/cardapio" className={`${buttonStyles('primary')} mt-8`}>
              Explorar cardápio
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <HeroEmblem className="mx-auto w-full max-w-xs sm:max-w-sm lg:max-w-md lg:justify-self-end" />
        </div>
        <svg
          viewBox="0 0 1440 90"
          preserveAspectRatio="none"
          className="absolute inset-x-0 -bottom-px h-10 w-full text-cream sm:h-16 lg:h-20"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M0 90Q720-34 1440 90Z" fill="currentColor" />
        </svg>
      </section>

      {showFeatured && (
        <section aria-labelledby="destaques-titulo" className="mx-auto max-w-page px-4 py-12 sm:px-6 sm:py-16">
          <div className="flex items-center gap-4">
            <h2 id="destaques-titulo" className="font-display text-2xl font-semibold text-ink sm:text-3xl">
              Nossos destaques
            </h2>
            <span aria-hidden="true" className="hidden h-px flex-1 bg-crimson/40 sm:block" />
            <Link
              to="/cardapio"
              className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm font-semibold text-crimson-700 underline-offset-4 hover:underline"
            >
              <span>
                Ver todos<span className="sr-only"> os itens do cardápio</span>
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8">
            {state.status === 'loading' && <CatalogSkeleton count={3} label="Carregando destaques…" />}
            {state.status === 'error' && <CatalogError message={state.message} onRetry={reload} />}
            {state.status === 'ready' && (
              <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {featured.map((product) => (
                  <li key={product.id} className="flex">
                    <ProductCard product={product} onOpen={setSelected} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      <section
        id="sobre"
        tabIndex={-1}
        aria-labelledby="sobre-titulo"
        className="mx-auto max-w-page px-4 pb-16 focus:outline-none sm:px-6"
      >
        <div className="on-crimson overflow-hidden rounded-3xl bg-crimson-700 text-onDark md:grid md:grid-cols-[1.15fr_1fr]">
          <div className="p-8 sm:p-12">
            <h2 id="sobre-titulo" className="font-display text-3xl font-semibold">
              Qualidade em cada detalhe
            </h2>
            <p className="mt-4 max-w-md leading-relaxed text-onDarkMuted">
              Da nossa cozinha à sua mesa, uma jornada de sabores que transforma refeições em momentos
              inesquecíveis.
            </p>
            <Link to="/cardapio" className={`${buttonStyles('outline-light')} mt-7`}>
              Ver o cardápio completo
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <HangingLanterns className="hidden h-full min-h-64 w-full md:block" />
        </div>
      </section>

      <ProductDetailDialog
        product={selected}
        category={selected && state.status === 'ready' ? findCategory(state.catalog, selected.categoryId) : undefined}
        onClose={() => setSelected(null)}
      />
    </>
  );
}
