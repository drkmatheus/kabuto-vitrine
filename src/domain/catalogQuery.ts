import type { Catalog, Category, Product } from './catalog';

/**
 * Consultas puras sobre o catálogo publicado: visibilidade, categorias,
 * pesquisa e filtro (T14–T18).
 */

/** Minúsculas, sem acentos e sem espaços repetidos — base da pesquisa. */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const byOrderThenName = (a: Product, b: Product): number =>
  a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'pt-BR');

export function sortedCategories(catalog: Catalog): Category[] {
  return [...catalog.categories].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'pt-BR'),
  );
}

/** Somente produtos publicados, na ordem de exibição. */
export function visibleProducts(catalog: Catalog): Product[] {
  return catalog.products.filter((product) => product.published).sort(byOrderThenName);
}

/** Destaques da página inicial: publicados e marcados como `featured`. */
export function featuredProducts(catalog: Catalog, limit = 3): Product[] {
  return visibleProducts(catalog)
    .filter((product) => product.featured)
    .slice(0, limit);
}

export type ProductFilter = {
  /** Termo digitado; ignora maiúsculas e acentos. Vazio = sem pesquisa. */
  query?: string;
  /** Id da categoria; vazio = todas. */
  categoryId?: string;
};

/**
 * Aplica pesquisa e categoria ao mesmo tempo (T18). A pesquisa considera o
 * nome e a descrição, o que permite achar um prato por ingrediente.
 */
export function filterProducts(catalog: Catalog, filter: ProductFilter = {}): Product[] {
  const query = normalizeText(filter.query ?? '');
  const categoryId = filter.categoryId ?? '';

  return visibleProducts(catalog).filter((product) => {
    if (categoryId && product.categoryId !== categoryId) return false;
    if (!query) return true;
    return normalizeText(`${product.name} ${product.description}`).includes(query);
  });
}

export function findCategory(catalog: Catalog, categoryId: string): Category | undefined {
  return catalog.categories.find((category) => category.id === categoryId);
}

/** Quantidade de produtos publicados por categoria (para o rótulo do filtro). */
export function countVisibleByCategory(catalog: Catalog): Map<string, number> {
  const counts = new Map<string, number>();
  for (const product of visibleProducts(catalog)) {
    counts.set(product.categoryId, (counts.get(product.categoryId) ?? 0) + 1);
  }
  return counts;
}
