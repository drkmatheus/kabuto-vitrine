import { describe, expect, it } from 'vitest';
import { makeProduct } from '@/test/fixtures';
import { CatalogSchema, ProductSchema, describeIssues } from './catalog';
import { makeCatalog } from '@/test/fixtures';

describe('ProductSchema', () => {
  it('aceita um produto completo e preenche featured=false quando ausente', () => {
    const { featured: _featured, ...withoutFeatured } = makeProduct();
    const parsed = ProductSchema.parse(withoutFeatured);
    expect(parsed.featured).toBe(false);
  });

  it('aceita produto sem preço', () => {
    const { price: _price, ...withoutPrice } = makeProduct();
    expect(ProductSchema.safeParse(withoutPrice).success).toBe(true);
  });

  it.each([
    ['nome vazio', { name: '   ' }],
    ['descrição vazia', { description: '' }],
    ['descrição acima do limite', { description: 'a'.repeat(1001) }],
    ['preço negativo', { price: -1 }],
    ['preço com mais de 2 casas', { price: 10.999 }],
    ['ordem negativa', { sortOrder: -1 }],
    ['ordem fracionária', { sortOrder: 1.5 }],
    ['id fora do formato slug', { id: 'Risoto De Cogumelos' }],
    ['imagem fora de /images/catalog/', { imagePath: '/etc/passwd' }],
    ['imagem com URL externa', { imagePath: 'https://evil.example/x.png' }],
    ['imagem com path traversal', { imagePath: '/images/catalog/../secret.png' }],
    ['imagem sem extensão válida', { imagePath: '/images/catalog/arquivo.exe' }],
  ])('rejeita %s', (_label, overrides) => {
    expect(ProductSchema.safeParse(makeProduct(overrides)).success).toBe(false);
  });

  it('rejeita propriedades inesperadas', () => {
    expect(ProductSchema.safeParse({ ...makeProduct(), isAdmin: true }).success).toBe(false);
  });
});

describe('CatalogSchema', () => {
  it('aceita um catálogo válido', () => {
    expect(CatalogSchema.safeParse(makeCatalog()).success).toBe(true);
  });

  it('aceita catálogo vazio', () => {
    expect(CatalogSchema.safeParse({ categories: [], products: [] }).success).toBe(true);
  });

  it('rejeita produto com categoria inexistente', () => {
    const catalog = makeCatalog();
    catalog.products.push(makeProduct({ id: 'x', categoryId: 'nao-existe' }));
    const result = CatalogSchema.safeParse(catalog);
    expect(result.success).toBe(false);
    if (!result.success) expect(describeIssues(result.error)).toContain('Categoria inexistente');
  });

  it('rejeita ids de produto duplicados', () => {
    const catalog = makeCatalog();
    catalog.products.push(makeProduct({ id: catalog.products[0]!.id }));
    expect(CatalogSchema.safeParse(catalog).success).toBe(false);
  });

  it('rejeita ids de categoria duplicados', () => {
    const catalog = makeCatalog();
    catalog.categories.push({ ...catalog.categories[0]! });
    expect(CatalogSchema.safeParse(catalog).success).toBe(false);
  });

  it('rejeita campos extras na raiz (destino não pode vir do cliente)', () => {
    expect(CatalogSchema.safeParse({ ...makeCatalog(), path: 'outro.json' }).success).toBe(false);
  });

  it('limita a quantidade de produtos', () => {
    const products = Array.from({ length: 501 }, (_, i) => makeProduct({ id: `p-${i}` }));
    expect(CatalogSchema.safeParse({ ...makeCatalog(), products }).success).toBe(false);
  });
});
