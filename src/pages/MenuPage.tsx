import { useMemo, useState } from 'react';
import type { Catalog, Product } from '@/domain/catalog';
import { filterProducts, findCategory, sortedCategories, visibleProducts } from '@/domain/catalogQuery';
import { usePublicCatalog } from '@/lib/publicCatalog';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import LeafOrnament from '@/components/art/LeafOrnament';
import { CatalogError, CatalogSkeleton, EmptyState } from '@/components/catalog/CatalogStates';
import CategoryTabs from '@/components/catalog/CategoryTabs';
import ProductCard from '@/components/catalog/ProductCard';
import ProductDetailDialog from '@/components/catalog/ProductDetailDialog';
import SearchField from '@/components/catalog/SearchField';
import Button from '@/components/ui/Button';
import ContactBand from '@/components/layout/ContactBand';

const itemsLabel = (n: number) => `${n} ${n === 1 ? 'item' : 'itens'}`;

/** Texto lido por leitores de tela quando o filtro muda (região `status`). */
function describeResults(count: number, query: string, categoryName: string | undefined): string {
  const filtered = query.trim() !== '' || categoryName !== undefined;
  if (!filtered) return `${itemsLabel(count)} no cardápio`;

  const found = `${itemsLabel(count)} ${count === 1 ? 'encontrado' : 'encontrados'}`;
  const parts = [found];
  if (categoryName) parts.push(`em ${categoryName}`);
  if (query.trim()) parts.push(`para “${query.trim()}”`);
  return parts.join(' ');
}

export default function MenuPage() {
  useDocumentTitle('Cardápio');
  const { state, reload } = usePublicCatalog();

  return (
    <>
      <section aria-labelledby="cardapio-titulo" className="on-dark relative overflow-hidden bg-night text-onDark">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(212,22,27,0.2),transparent_65%)]"
        />
        <div className="relative mx-auto max-w-page px-4 py-14 text-center sm:px-6 sm:py-20">
          <h1 id="cardapio-titulo" className="font-display text-4xl font-semibold sm:text-5xl">
            Nosso Cardápio
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-base text-onDarkMuted sm:text-lg">
            Uma seleção da culinária japonesa para todos os gostos.
          </p>
          <LeafOrnament className="mx-auto mt-6 h-5 w-48 text-crimson-400" />
        </div>
      </section>

      <section aria-labelledby="itens-titulo" className="mx-auto max-w-page px-4 py-10 sm:px-6 sm:py-12">
        <h2 id="itens-titulo" className="sr-only">
          Itens do cardápio
        </h2>

        {state.status === 'loading' && <CatalogSkeleton count={6} />}
        {state.status === 'error' && <CatalogError message={state.message} onRetry={reload} />}
        {state.status === 'ready' && <MenuContent catalog={state.catalog} />}
      </section>

      <ContactBand />
    </>
  );
}

function MenuContent({ catalog }: { catalog: Catalog }) {
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [selected, setSelected] = useState<Product | null>(null);

  const categories = useMemo(() => sortedCategories(catalog), [catalog]);
  const products = useMemo(() => filterProducts(catalog, { query, categoryId }), [catalog, query, categoryId]);
  const hasAnyVisible = useMemo(() => visibleProducts(catalog).length > 0, [catalog]);

  const category = categoryId ? findCategory(catalog, categoryId) : undefined;

  const clearFilters = () => {
    setQuery('');
    setCategoryId('');
  };

  // T20: catálogo vazio (nada publicado) é diferente de "nenhum resultado".
  if (!hasAnyVisible) {
    return (
      <EmptyState title="O cardápio está sendo preparado">
        Ainda não há itens publicados. Volte em breve!
      </EmptyState>
    );
  }

  return (
    <>
      <CategoryTabs categories={categories} value={categoryId} onChange={setCategoryId} />
      <SearchField value={query} onChange={setQuery} className="mx-auto mt-5 max-w-md" />

      <p role="status" className="mt-6 text-center text-sm text-muted">
        {describeResults(products.length, query, category?.name)}
      </p>

      <div className="mt-6">
        {products.length > 0 ? (
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <li key={product.id} className="flex">
                <ProductCard product={product} onOpen={setSelected} />
              </li>
            ))}
          </ul>
        ) : category && !query.trim() ? (
          <EmptyState
            title={`Ainda não há itens em ${category.name}`}
            action={<Button onClick={clearFilters}>Ver todos os itens</Button>}
          >
            Novidades chegam em breve. Enquanto isso, confira as outras categorias.
          </EmptyState>
        ) : (
          <EmptyState
            title="Nenhum item encontrado"
            action={<Button onClick={clearFilters}>Limpar filtros</Button>}
          >
            Tente outro termo de pesquisa ou outra categoria.
          </EmptyState>
        )}
      </div>

      <ProductDetailDialog
        product={selected}
        category={selected ? findCategory(catalog, selected.categoryId) : undefined}
        onClose={() => setSelected(null)}
      />
    </>
  );
}
