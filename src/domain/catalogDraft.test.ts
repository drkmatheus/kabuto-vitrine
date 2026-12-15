import { describe, expect, it } from 'vitest';
import { makeCatalog, makeProduct } from '@/test/fixtures';
import { CatalogSchema, type Catalog, type Product } from './catalog';
import { diffCatalog, makeProductId, nextSortOrder, rebaseDraft, sameProduct, summarizeDiff } from './catalogDraft';

describe('diffCatalog', () => {
  it('sem mudanças não há diferenças', () => {
    const base = makeCatalog();
    const diff = diffCatalog(base, structuredClone(base));
    expect(diff.hasChanges).toBe(false);
  });

  it('detecta adicionado, alterado, ocultado, exibido e removido', () => {
    const base = makeCatalog();
    const working = structuredClone(base);

    working.products.push(makeProduct({ id: 'novo', name: 'Novo', imagePath: '/images/catalog/novo.svg' }));
    working.products.find((p) => p.id === 'petit-gateau')!.name = 'Petit Gâteau Duplo';
    working.products.find((p) => p.id === 'bruschetta-classica')!.published = false;
    working.products.find((p) => p.id === 'prato-oculto')!.published = true;
    working.products = working.products.filter((p) => p.id !== 'risoto-de-cogumelos');

    const diff = diffCatalog(base, working);
    expect(diff.created.map((p) => p.id)).toEqual(['novo']);
    expect(diff.updated.map((p) => p.id)).toEqual(['petit-gateau']);
    expect(diff.hidden.map((p) => p.id)).toEqual(['bruschetta-classica']);
    expect(diff.revealed.map((p) => p.id)).toEqual(['prato-oculto']);
    expect(diff.removed.map((p) => p.id)).toEqual(['risoto-de-cogumelos']);
    expect(diff.hasChanges).toBe(true);
  });

  it('só ocultar não conta como alteração de dados', () => {
    const base = makeCatalog();
    const working = structuredClone(base);
    working.products[0]!.published = false;

    const diff = diffCatalog(base, working);
    expect(diff.hidden).toHaveLength(1);
    expect(diff.updated).toHaveLength(0);
  });

  it('ocultar e editar ao mesmo tempo conta nas duas listas', () => {
    const base = makeCatalog();
    const working = structuredClone(base);
    working.products[0]!.published = false;
    working.products[0]!.name = 'Outro nome';

    const diff = diffCatalog(base, working);
    expect(diff.hidden).toHaveLength(1);
    expect(diff.updated).toHaveLength(1);
  });

  it('desfazer uma edição volta a não haver diferença', () => {
    const base = makeCatalog();
    const working = structuredClone(base);
    working.products[0]!.price = 1;
    working.products[0]!.price = base.products[0]!.price;
    expect(diffCatalog(base, working).hasChanges).toBe(false);
  });
});

describe('rebaseDraft (T51)', () => {
  const rebase = (mutateWorking: (c: Catalog) => void, mutateNewBase: (c: Catalog) => void) => {
    const oldBase = makeCatalog();
    const working = structuredClone(oldBase);
    const newBase = structuredClone(oldBase);
    mutateWorking(working);
    mutateNewBase(newBase);
    return rebaseDraft(oldBase, working, newBase);
  };
  const byId = (c: Catalog, id: string) => c.products.find((p) => p.id === id);

  it('sem mudanças locais, adota a versão nova inteira', () => {
    const result = rebase(
      () => {},
      (n) => {
        n.products[0]!.name = 'Alterado por outra pessoa';
        n.products.push(makeProduct({ id: 'novo-remoto', imagePath: '/images/catalog/n.svg' }));
      },
    );
    expect(byId(result, 'bruschetta-classica')?.name).toBe('Alterado por outra pessoa');
    expect(byId(result, 'novo-remoto')).toBeDefined();
  });

  it('preserva o que o usuário editou e mantém o que o outro publicou', () => {
    const result = rebase(
      (w) => (w.products.find((p) => p.id === 'petit-gateau')!.price = 40),
      (n) => (n.products.find((p) => p.id === 'bruschetta-classica')!.price = 99),
    );
    expect(byId(result, 'petit-gateau')?.price).toBe(40);
    expect(byId(result, 'bruschetta-classica')?.price).toBe(99);
  });

  it('em edição dos dois lados, a do usuário prevalece', () => {
    const result = rebase(
      (w) => (w.products[0]!.name = 'Meu nome'),
      (n) => (n.products[0]!.name = 'Nome do outro'),
    );
    expect(result.products[0]?.name).toBe('Meu nome');
  });

  it('mantém produtos criados pelo usuário', () => {
    const result = rebase(
      (w) => w.products.push(makeProduct({ id: 'meu-novo', imagePath: '/images/catalog/m.svg' })),
      () => {},
    );
    expect(byId(result, 'meu-novo')).toBeDefined();
  });

  it('aplica a remoção feita pelo usuário', () => {
    const result = rebase(
      (w) => (w.products = w.products.filter((p) => p.id !== 'petit-gateau')),
      () => {},
    );
    expect(byId(result, 'petit-gateau')).toBeUndefined();
  });

  it('não ressuscita o que o outro removeu e o usuário não tocou', () => {
    const result = rebase(
      () => {},
      (n) => (n.products = n.products.filter((p) => p.id !== 'petit-gateau')),
    );
    expect(byId(result, 'petit-gateau')).toBeUndefined();
  });

  it('mantém a edição do usuário mesmo se o outro removeu o produto', () => {
    const result = rebase(
      (w) => (w.products.find((p) => p.id === 'petit-gateau')!.name = 'Editado'),
      (n) => (n.products = n.products.filter((p) => p.id !== 'petit-gateau')),
    );
    expect(byId(result, 'petit-gateau')?.name).toBe('Editado');
  });

  it('usa as categorias da versão nova', () => {
    const result = rebase(
      () => {},
      (n) => n.categories.push({ id: 'bebidas', name: 'Bebidas', sortOrder: 4 }),
    );
    expect(result.categories.map((c) => c.id)).toContain('bebidas');
  });

  it('o resultado continua válido pelo schema', () => {
    const result = rebase(
      (w) => w.products.push(makeProduct({ id: 'meu-novo', imagePath: '/images/catalog/m.svg' })),
      (n) => (n.products[0]!.price = 1),
    );
    expect(CatalogSchema.safeParse(result).success).toBe(true);
  });
});

describe('summarizeDiff', () => {
  it('mostra só o que mudou, com plural correto', () => {
    const base = makeCatalog();
    const working = structuredClone(base);
    working.products.push(makeProduct({ id: 'a', imagePath: '/images/catalog/a.svg' }));
    working.products.push(makeProduct({ id: 'b', imagePath: '/images/catalog/b.svg' }));
    working.products[0]!.published = false;
    working.products = working.products.filter((p) => p.id !== 'petit-gateau');

    expect(summarizeDiff(diffCatalog(base, working))).toBe('2 adicionados, 1 ocultado, 1 removido');
  });

  it('sem diferenças', () => {
    const base = makeCatalog();
    expect(summarizeDiff(diffCatalog(base, base))).toBe('nenhuma alteração');
  });
});

describe('sameProduct', () => {
  it('compara campo a campo, independente da ordem das chaves', () => {
    const a = makeProduct();
    const b = Object.fromEntries(Object.entries(a).reverse()) as Product; // mesmas chaves, outra ordem
    expect(Object.keys(b)).not.toEqual(Object.keys(a));
    expect(sameProduct(a, b)).toBe(true);
    expect(sameProduct(a, { ...a, price: undefined })).toBe(false);
  });
});

describe('makeProductId', () => {
  it('gera slug sem acentos nem símbolos', () => {
    expect(makeProductId('Filé Mignon ao Molho Madeira!', [])).toBe('file-mignon-ao-molho-madeira');
  });

  it('evita ids já usados', () => {
    expect(makeProductId('Petit Gâteau', ['petit-gateau'])).toBe('petit-gateau-2');
    expect(makeProductId('Petit Gâteau', ['petit-gateau', 'petit-gateau-2'])).toBe('petit-gateau-3');
  });

  it('usa um id padrão quando o nome não tem letras ou números', () => {
    expect(makeProductId('***', [])).toBe('produto');
  });

  it('respeita o formato aceito pelo schema', () => {
    expect(makeProductId('A'.repeat(200), [])).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    expect(makeProductId('A'.repeat(200), []).length).toBeLessThanOrEqual(80);
  });
});

describe('nextSortOrder', () => {
  it('é a posição seguinte à maior existente', () => {
    expect(nextSortOrder(makeCatalog())).toBe(5);
    expect(nextSortOrder({ categories: [], products: [] })).toBe(0);
  });
});
