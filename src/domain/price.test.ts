import { describe, expect, it } from 'vitest';
import { formatPrice, parsePriceInput, priceToInput } from './price';

const plain = (s: string | null) => s?.replace(/\s/g, ' ');

describe('formatPrice', () => {
  it('formata em reais', () => {
    expect(plain(formatPrice(34.9))).toBe('R$ 34,90');
    expect(plain(formatPrice(1234.5))).toBe('R$ 1.234,50');
    expect(plain(formatPrice(0))).toBe('R$ 0,00');
  });

  it('sem preço devolve null', () => {
    expect(formatPrice(undefined)).toBeNull();
  });
});

describe('parsePriceInput', () => {
  it.each([
    ['34,90', 34.9],
    ['34.90', 34.9],
    ['34', 34],
    ['R$ 62,90', 62.9],
    ['  1.234,56 ', 1234.56],
    ['1.234', 1234],
    ['0', 0],
    ['7,5', 7.5],
  ])('interpreta %s', (text, value) => {
    expect(parsePriceInput(text)).toEqual({ ok: true, value });
  });

  it('texto vazio significa sem preço', () => {
    expect(parsePriceInput('')).toEqual({ ok: true, value: undefined });
    expect(parsePriceInput('   ')).toEqual({ ok: true, value: undefined });
  });

  it.each(['abc', '12,345', '-5', '1,2,3', '10 reais', '100000'])('rejeita %s', (text) => {
    expect(parsePriceInput(text)).toEqual({ ok: false });
  });
});

describe('priceToInput', () => {
  it('converte para o formato do campo', () => {
    expect(priceToInput(34.9)).toBe('34,90');
    expect(priceToInput(undefined)).toBe('');
  });
});
