import type { ZodIssue } from 'zod';
import { LIMITS, ProductSchema, type Category, type ProductDraft } from './catalog';
import { parsePriceInput, priceToInput } from './price';

/**
 * Validação do formulário de produto (T38). Reaproveita `ProductSchema`, o
 * mesmo contrato que a Function aplica, e traduz os problemas em mensagens
 * por campo.
 */

export type ProductFormValues = {
  name: string;
  description: string;
  categoryId: string;
  imagePath: string;
  /** Texto digitado ("34,90"); vazio = sem preço. */
  priceText: string;
  sortOrderText: string;
  featured: boolean;
  published: boolean;
};

export type ProductFormField = keyof ProductFormValues;
export type ProductFormErrors = Partial<Record<ProductFormField, string>>;

export type ProductFormResult =
  | { ok: true; draft: ProductDraft }
  | { ok: false; errors: ProductFormErrors };

/** Campos na ordem em que aparecem na tela (para focar o primeiro com erro). */
export const FORM_FIELD_ORDER: readonly ProductFormField[] = [
  'name',
  'description',
  'categoryId',
  'priceText',
  'imagePath',
  'sortOrderText',
  'featured',
  'published',
];

export function toFormValues(draft: ProductDraft): ProductFormValues {
  return {
    name: draft.name,
    description: draft.description,
    categoryId: draft.categoryId,
    imagePath: draft.imagePath,
    priceText: priceToInput(draft.price),
    sortOrderText: String(draft.sortOrder),
    featured: draft.featured,
    published: draft.published,
  };
}

const DraftSchema = ProductSchema.omit({ id: true });

/** Chave do schema → campo do formulário. */
const FIELD_FOR_KEY: Record<string, ProductFormField> = {
  name: 'name',
  description: 'description',
  categoryId: 'categoryId',
  imagePath: 'imagePath',
  price: 'priceText',
  sortOrder: 'sortOrderText',
};

function messageFor(key: string, issue: ZodIssue, values: ProductFormValues): string | null {
  switch (key) {
    case 'name':
      return issue.code === 'too_big'
        ? `O nome deve ter no máximo ${LIMITS.maxNameLength} caracteres.`
        : 'Informe o nome do produto.';
    case 'description':
      return issue.code === 'too_big'
        ? `A descrição deve ter no máximo ${LIMITS.maxDescriptionLength} caracteres.`
        : 'Informe a descrição do produto.';
    case 'categoryId':
      return 'Selecione uma categoria.';
    case 'imagePath':
      // O caminho é preenchido pelo envio da foto; só chega inválido se o catálogo foi editado à mão.
      return values.imagePath.trim() === ''
        ? 'Escolha uma foto do prato.'
        : 'A imagem atual não é válida. Escolha outra foto.';
    case 'price':
      return 'Informe um valor válido, como 34,90.';
    case 'sortOrder':
      return `Informe um número inteiro entre 0 e ${LIMITS.maxSortOrder}.`;
    default:
      return null;
  }
}

export function validateProductForm(values: ProductFormValues, categories: Category[]): ProductFormResult {
  const errors: ProductFormErrors = {};

  const price = parsePriceInput(values.priceText);
  if (!price.ok) errors.priceText = 'Informe um valor válido, como 34,90.';

  const sortOrderText = values.sortOrderText.trim();

  const parsed = DraftSchema.safeParse({
    name: values.name,
    description: values.description,
    categoryId: values.categoryId,
    imagePath: values.imagePath.trim(),
    price: price.ok ? price.value : undefined,
    sortOrder: sortOrderText === '' ? Number.NaN : Number(sortOrderText),
    published: values.published,
    featured: values.featured,
  });

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0]);
      const field = FIELD_FOR_KEY[key];
      const message = messageFor(key, issue, values);
      if (field && message) errors[field] ??= message;
    }
  }

  if (values.categoryId && !categories.some((category) => category.id === values.categoryId)) {
    errors.categoryId = 'Selecione uma categoria válida.';
  }

  if (!parsed.success || Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, draft: parsed.data };
}
