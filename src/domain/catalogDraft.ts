import type { Catalog, Product } from './catalog';

/**
 * Funções puras sobre o estado de trabalho do painel (T39/T40).
 * O catálogo carregado (`base`) é a referência já publicada; o catálogo em
 * edição (`working`) fica só em memória até a publicação explícita.
 */

const PRODUCT_FIELDS = [
  'id',
  'name',
  'description',
  'categoryId',
  'imagePath',
  'price',
  'sortOrder',
  'published',
  'featured',
] as const satisfies readonly (keyof Product)[];

export function sameProduct(a: Product, b: Product): boolean {
  return PRODUCT_FIELDS.every((field) => a[field] === b[field]);
}

export type DraftDiff = {
  created: Product[];
  /** Mudou algum dado além da visibilidade. */
  updated: Product[];
  /** Estava visível e passou a oculto. */
  hidden: Product[];
  /** Estava oculto e passou a visível. */
  revealed: Product[];
  removed: Product[];
  hasChanges: boolean;
};

/**
 * Compara o catálogo publicado com o rascunho. Um produto pode aparecer em
 * `updated` e também em `hidden`/`revealed` quando mudou de dados e de
 * visibilidade ao mesmo tempo.
 */
export function diffCatalog(base: Catalog, working: Catalog): DraftDiff {
  const baseById = new Map(base.products.map((product) => [product.id, product]));
  const workingIds = new Set(working.products.map((product) => product.id));

  const created: Product[] = [];
  const updated: Product[] = [];
  const hidden: Product[] = [];
  const revealed: Product[] = [];

  for (const product of working.products) {
    const original = baseById.get(product.id);
    if (!original) {
      created.push(product);
      continue;
    }
    if (sameProduct(original, product)) continue;

    if (original.published && !product.published) hidden.push(product);
    if (!original.published && product.published) revealed.push(product);

    const dataChanged = !sameProduct({ ...original, published: product.published }, product);
    if (dataChanged) updated.push(product);
  }

  const removed = base.products.filter((product) => !workingIds.has(product.id));
  const hasChanges =
    created.length + updated.length + hidden.length + revealed.length + removed.length > 0;

  return { created, updated, hidden, revealed, removed, hasChanges };
}

/**
 * Reaplica as alterações do rascunho sobre uma versão mais nova do catálogo
 * (T51). A mescla é por produto: o que o administrador mexeu prevalece; o que
 * ele não tocou vem da versão nova (inclusive o que outra pessoa publicou).
 */
export function rebaseDraft(oldBase: Catalog, working: Catalog, newBase: Catalog): Catalog {
  const oldById = new Map(oldBase.products.map((product) => [product.id, product]));
  const workingById = new Map(working.products.map((product) => [product.id, product]));
  const newIds = new Set(newBase.products.map((product) => product.id));

  const userTouched = (id: string): boolean => {
    const before = oldById.get(id);
    const now = workingById.get(id);
    if (!before || !now) return before !== now; // criado ou removido pelo usuário
    return !sameProduct(before, now);
  };

  const products: Product[] = [];

  for (const product of newBase.products) {
    if (!userTouched(product.id)) {
      products.push(product);
      continue;
    }
    const mine = workingById.get(product.id);
    if (mine) products.push(mine); // editado (ou recriado) pelo usuário
    // senão: o usuário removeu este produto, e a remoção prevalece
  }

  // Criados pelo usuário e editados por ele mas removidos na versão nova.
  for (const product of working.products) {
    if (!newIds.has(product.id) && userTouched(product.id)) products.push(product);
  }

  return { categories: newBase.categories, products };
}

export type DiffSection = { label: string; items: Product[] };

/** Grupos não vazios do resumo ("Adicionados", "Removidos"…), na ordem de exibição. */
export function diffSections(diff: DraftDiff): DiffSection[] {
  return [
    { label: 'Adicionados', items: diff.created },
    { label: 'Alterados', items: diff.updated },
    { label: 'Tornados visíveis', items: diff.revealed },
    { label: 'Ocultados da vitrine', items: diff.hidden },
    { label: 'Removidos do catálogo', items: diff.removed },
  ].filter((section) => section.items.length > 0);
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** "2 adicionados, 1 ocultado" — só mostra o que mudou. Usado na UI e no commit. */
export function summarizeDiff(diff: DraftDiff): string {
  const parts: string[] = [];
  if (diff.created.length) parts.push(plural(diff.created.length, 'adicionado', 'adicionados'));
  if (diff.updated.length) parts.push(plural(diff.updated.length, 'alterado', 'alterados'));
  if (diff.revealed.length) parts.push(plural(diff.revealed.length, 'exibido', 'exibidos'));
  if (diff.hidden.length) parts.push(plural(diff.hidden.length, 'ocultado', 'ocultados'));
  if (diff.removed.length) parts.push(plural(diff.removed.length, 'removido', 'removidos'));
  return parts.length > 0 ? parts.join(', ') : 'nenhuma alteração';
}

/** Gera um id em slug a partir do nome, sem repetir nenhum id existente. */
export function makeProductId(name: string, existingIds: Iterable<string>): string {
  const taken = new Set(existingIds);
  const base =
    name
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 70)
      .replace(/-+$/g, '') || 'produto';

  if (!taken.has(base)) return base;
  for (let n = 2; ; n += 1) {
    const candidate = `${base}-${n}`;
    if (!taken.has(candidate)) return candidate;
  }
}

/** Próxima posição de exibição (depois do último produto). */
export function nextSortOrder(catalog: Catalog): number {
  return catalog.products.reduce((max, product) => Math.max(max, product.sortOrder), -1) + 1;
}
