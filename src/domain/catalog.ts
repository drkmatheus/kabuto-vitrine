import { z } from 'zod';

/**
 * Modelo e contrato de validação do catálogo (T07/T08).
 *
 * Este arquivo é a única fonte de verdade da estrutura do catálogo: o frontend
 * valida o JSON publicado com ele e a Pages Function valida o payload do painel
 * com o mesmo schema.
 */

export const LIMITS = {
  maxCategories: 100,
  maxProducts: 500,
  maxNameLength: 120,
  maxDescriptionLength: 1000,
  maxPrice: 99999.99,
  maxSortOrder: 9999,
} as const;

/** Imagens ficam versionadas no repositório, em `public/images/catalog/`. */
export const IMAGE_PATH_PATTERN =
  /^\/images\/catalog\/[A-Za-z0-9][A-Za-z0-9._-]*\.(?:svg|png|jpe?g|webp|avif)$/i;

/** Identificadores estáveis em formato de slug (`risoto-de-cogumelos`). */
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const CategorySchema = z.strictObject({
  id: z.string().regex(SLUG_PATTERN).max(60),
  name: z.string().trim().min(1).max(80),
  sortOrder: z.number().int().min(0).max(LIMITS.maxSortOrder),
});

export const ProductSchema = z.strictObject({
  id: z.string().regex(SLUG_PATTERN).max(80),
  name: z.string().trim().min(1).max(LIMITS.maxNameLength),
  description: z.string().trim().min(1).max(LIMITS.maxDescriptionLength),
  categoryId: z.string().regex(SLUG_PATTERN).max(60),
  imagePath: z.string().regex(IMAGE_PATH_PATTERN),
  /** Preço em reais. Opcional: produtos sem preço mostram apenas a descrição. */
  price: z.number().min(0).max(LIMITS.maxPrice).multipleOf(0.01).optional(),
  sortOrder: z.number().int().min(0).max(LIMITS.maxSortOrder),
  /** `true` = visível na vitrine; `false` = oculto sem precisar excluir. */
  published: z.boolean(),
  /** `true` = aparece em "Nossos destaques" na página inicial. */
  featured: z.boolean().default(false),
});

export const CatalogSchema = z
  .strictObject({
    categories: z.array(CategorySchema).max(LIMITS.maxCategories),
    products: z.array(ProductSchema).max(LIMITS.maxProducts),
  })
  .superRefine((catalog, ctx) => {
    const categoryIds = new Set<string>();
    catalog.categories.forEach((category, index) => {
      if (categoryIds.has(category.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['categories', index, 'id'],
          message: `Categoria duplicada: ${category.id}`,
        });
      }
      categoryIds.add(category.id);
    });

    const productIds = new Set<string>();
    catalog.products.forEach((product, index) => {
      if (!categoryIds.has(product.categoryId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['products', index, 'categoryId'],
          message: `Categoria inexistente: ${product.categoryId}`,
        });
      }
      if (productIds.has(product.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['products', index, 'id'],
          message: `ID de produto duplicado: ${product.id}`,
        });
      }
      productIds.add(product.id);
    });
  });

export type Category = z.infer<typeof CategorySchema>;
export type Product = z.infer<typeof ProductSchema>;
export type Catalog = z.infer<typeof CatalogSchema>;

/** Valores editáveis de um produto. O `id` só existe depois de criado. */
export type ProductDraft = Omit<Product, 'id'> & { id?: string };

export const EMPTY_CATALOG: Catalog = { categories: [], products: [] };

/**
 * Representação canônica do catálogo, para saber se duas cópias são iguais
 * (ex.: o JSON publicado já é o que o painel enviou?). Passa pelo schema para
 * normalizar a ordem das chaves e os valores opcionais.
 */
export function catalogFingerprint(catalog: Catalog): string {
  return JSON.stringify(CatalogSchema.parse(catalog));
}

/** Resume os primeiros problemas de validação para exibição ao usuário. */
export function describeIssues(error: z.ZodError, max = 5): string {
  return error.issues
    .slice(0, max)
    .map((issue) => {
      const path = issue.path.join('.');
      return path ? `${path}: ${issue.message}` : issue.message;
    })
    .join('; ');
}
