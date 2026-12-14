import { describe, expect, it } from 'vitest';
import { makeCatalog, makeProduct } from '@/test/fixtures';
import {
  countVisibleByCategory,
  featuredProducts,
  filterProducts,
  normalizeText,
  sortedCategories,
  visibleProducts,
} from './catalogQuery';

describe('normalizeText', () => {
  it('remove acentos, ignora maiúsculas e espaços repetidos', () => {
    expect(normalizeText('  ÁÇÃO   Pão  ')).toBe('acao pao');
    expect(normalizeText('CORAÇÃO')).toBe('coracao');
  });
});

describe('visibleProducts', () => {
  it('devolve só os publicados, por ordem de exibição', () => {
    const ids = visibleProducts(makeCatalog()).map((p) => p.id);
    expect(ids).toEqual(['bruschetta-classica', 'risoto-de-cogumelos', 'petit-gateau']);
  });

  it('desempata pelo nome quando a ordem é igual', () => {
    const catalog = makeCatalog({
      products: [
        makeProduct({ id: 'b', name: 'Beta', sortOrder: 1 }),
        makeProduct({ id: 'a', name: 'Alfa', sortOrder: 1 }),
      ],
    });
    expect(visibleProducts(catalog).map((p) => p.id)).toEqual(['a', 'b']);
  });
});

describe('featuredProducts', () => {
  it('devolve só destaques publicados e respeita o limite', () => {
    const catalog = makeCatalog({
      products: [
        makeProduct({ id: 'a', sortOrder: 1, featured: true }),
        makeProduct({ id: 'b', sortOrder: 2, featured: true, published: false }),
        makeProduct({ id: 'c', sortOrder: 3, featured: true }),
        makeProduct({ id: 'd', sortOrder: 4, featured: true }),
        makeProduct({ id: 'e', sortOrder: 5, featured: false }),
      ],
    });
    expect(featuredProducts(catalog, 2).map((p) => p.id)).toEqual(['a', 'c']);
  });

  it('devolve lista vazia quando ninguém é destaque', () => {
    const catalog = makeCatalog({ products: [makeProduct({ featured: false })] });
    expect(featuredProducts(catalog)).toEqual([]);
  });
});

describe('filterProducts', () => {
  const catalog = makeCatalog();

  it('sem filtros devolve todos os visíveis', () => {
    expect(filterProducts(catalog)).toHaveLength(3);
  });

  it('filtra por categoria e volta a todas com categoria vazia', () => {
    expect(filterProducts(catalog, { categoryId: 'entradas' }).map((p) => p.id)).toEqual([
      'bruschetta-classica',
    ]);
    expect(filterProducts(catalog, { categoryId: '' })).toHaveLength(3);
  });

  it('pesquisa ignorando maiúsculas e acentos', () => {
    expect(filterProducts(catalog, { query: 'BRUSCHETTA' })).toHaveLength(1);
    expect(filterProducts(catalog, { query: 'gateau' }).map((p) => p.id)).toEqual(['petit-gateau']);
    expect(filterProducts(catalog, { query: 'classica' })).toHaveLength(1);
  });

  it('pesquisa também pela descrição (ingrediente)', () => {
    expect(filterProducts(catalog, { query: 'cogumelos' }).map((p) => p.id)).toEqual([
      'risoto-de-cogumelos',
    ]);
  });

  it('combina pesquisa e categoria (T18)', () => {
    expect(filterProducts(catalog, { query: 'cogumelos', categoryId: 'pratos-principais' })).toHaveLength(1);
    expect(filterProducts(catalog, { query: 'cogumelos', categoryId: 'entradas' })).toHaveLength(0);
  });

  it('nunca devolve produto oculto, mesmo que combine com a pesquisa', () => {
    expect(filterProducts(catalog, { query: 'oculto' })).toEqual([]);
  });

  it('categoria sem produtos devolve lista vazia', () => {
    const withEmpty = makeCatalog();
    withEmpty.categories.push({ id: 'bebidas', name: 'Bebidas', sortOrder: 4 });
    expect(filterProducts(withEmpty, { categoryId: 'bebidas' })).toEqual([]);
  });
});

describe('categorias', () => {
  it('ordena por sortOrder', () => {
    const catalog = makeCatalog();
    catalog.categories.reverse();
    expect(sortedCategories(catalog).map((c) => c.id)).toEqual([
      'entradas',
      'pratos-principais',
      'sobremesas',
    ]);
  });

  it('conta apenas produtos visíveis por categoria', () => {
    const counts = countVisibleByCategory(makeCatalog());
    expect(counts.get('pratos-principais')).toBe(1); // o oculto não conta
    expect(counts.get('entradas')).toBe(1);
  });
});
