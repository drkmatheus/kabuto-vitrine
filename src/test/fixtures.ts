import type { Catalog, Category, Product } from '@/domain/catalog';

export function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'risoto-de-cogumelos',
    name: 'Risoto de Cogumelos',
    description: 'Arroz arbóreo, cogumelos frescos e parmesão.',
    categoryId: 'pratos-principais',
    imagePath: '/images/catalog/risoto-de-cogumelos.svg',
    price: 62.9,
    sortOrder: 1,
    published: true,
    featured: false,
    ...overrides,
  };
}

export function makeCategory(overrides: Partial<Category> = {}): Category {
  return { id: 'pratos-principais', name: 'Pratos Principais', sortOrder: 2, ...overrides };
}

export function makeCatalog(overrides: Partial<Catalog> = {}): Catalog {
  return {
    categories: [
      makeCategory({ id: 'entradas', name: 'Entradas', sortOrder: 1 }),
      makeCategory(),
      makeCategory({ id: 'sobremesas', name: 'Sobremesas', sortOrder: 3 }),
    ],
    products: [
      makeProduct({
        id: 'bruschetta-classica',
        name: 'Bruschetta Clássica',
        description: 'Pão artesanal, tomate fresco, manjericão e azeite.',
        categoryId: 'entradas',
        imagePath: '/images/catalog/bruschetta-classica.svg',
        price: 34.9,
        sortOrder: 1,
      }),
      makeProduct({ sortOrder: 2, featured: true }),
      makeProduct({
        id: 'petit-gateau',
        name: 'Petit Gâteau',
        description: 'Bolo quente de chocolate com sorvete de creme.',
        categoryId: 'sobremesas',
        imagePath: '/images/catalog/petit-gateau.svg',
        price: 32.9,
        sortOrder: 3,
      }),
      makeProduct({
        id: 'prato-oculto',
        name: 'Prato Oculto',
        description: 'Não deve aparecer na vitrine.',
        imagePath: '/images/catalog/prato-oculto.svg',
        sortOrder: 4,
        published: false,
      }),
    ],
    ...overrides,
  };
}
