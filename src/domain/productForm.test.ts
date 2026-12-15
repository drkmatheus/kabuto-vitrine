import { describe, expect, it } from 'vitest';
import { makeCatalog, makeProduct } from '@/test/fixtures';
import { toFormValues, validateProductForm, type ProductFormValues } from './productForm';

const { id: _id, ...draft } = makeProduct();
const categories = makeCatalog().categories;
const valid = (): ProductFormValues => toFormValues(draft);

describe('validateProductForm', () => {
  it('aceita valores válidos e devolve o rascunho normalizado', () => {
    const result = validateProductForm(
      { ...valid(), name: '  Risoto  ', description: ' Cremoso ', priceText: 'R$ 62,90', sortOrderText: ' 3 ' },
      categories,
    );
    expect(result).toEqual({
      ok: true,
      draft: expect.objectContaining({ name: 'Risoto', description: 'Cremoso', price: 62.9, sortOrder: 3 }),
    });
  });

  it('aceita produto sem preço', () => {
    const result = validateProductForm({ ...valid(), priceText: '' }, categories);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.draft.price).toBeUndefined();
  });

  it('mostra uma mensagem por campo inválido (T38)', () => {
    const result = validateProductForm(
      {
        name: '   ',
        description: '',
        categoryId: '',
        imagePath: '',
        priceText: 'abc',
        sortOrderText: '-2',
        featured: false,
        published: true,
      },
      categories,
    );

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors).toEqual({
      name: 'Informe o nome do produto.',
      description: 'Informe a descrição do produto.',
      categoryId: 'Selecione uma categoria.',
      imagePath: 'Escolha uma foto do prato.',
      priceText: 'Informe um valor válido, como 34,90.',
      sortOrderText: 'Informe um número inteiro entre 0 e 9999.',
    });
  });

  it('imagem atual com caminho inválido pede outra foto (não fala em "caminho")', () => {
    const result = validateProductForm({ ...valid(), imagePath: 'https://outro-site.com/foto.png' }, categories);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.imagePath).toBe('A imagem atual não é válida. Escolha outra foto.');
  });

  it('aceita o caminho de uma foto enviada pelo painel', () => {
    const result = validateProductForm({ ...valid(), imagePath: '/images/catalog/img-333333333333.jpg' }, categories);
    expect(result.ok).toBe(true);
  });

  it('rejeita nome e descrição acima do limite', () => {
    const result = validateProductForm(
      { ...valid(), name: 'a'.repeat(121), description: 'b'.repeat(1001) },
      categories,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.name).toContain('120');
    expect(result.errors.description).toContain('1000');
  });

  it('rejeita categoria que não existe no catálogo', () => {
    const result = validateProductForm({ ...valid(), categoryId: 'fantasma' }, categories);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.categoryId).toBe('Selecione uma categoria válida.');
  });

  it.each(['1.5', 'abc', '', '10000'])('rejeita ordem inválida (%s)', (sortOrderText) => {
    const result = validateProductForm({ ...valid(), sortOrderText }, categories);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.sortOrderText).toBeDefined();
  });

  it('a visibilidade e o destaque passam adiante', () => {
    const result = validateProductForm({ ...valid(), published: false, featured: true }, categories);
    expect(result.ok && result.draft).toMatchObject({ published: false, featured: true });
  });
});

describe('toFormValues', () => {
  it('converte para texto editável', () => {
    expect(toFormValues(draft)).toMatchObject({ priceText: '62,90', sortOrderText: '1', published: true });
  });
});
