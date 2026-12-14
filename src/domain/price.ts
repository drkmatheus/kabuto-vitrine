import { LIMITS } from './catalog';

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** `34.9` → `R$ 34,90`. Sem preço (`undefined`) retorna `null`. */
export function formatPrice(price: number | undefined): string | null {
  return price === undefined ? null : brl.format(price);
}

export type PriceParseResult = { ok: true; value: number | undefined } | { ok: false };

/**
 * Interpreta o texto digitado no painel: `34,90`, `34.90`, `R$ 1.234,56`.
 * Texto vazio significa "sem preço".
 */
export function parsePriceInput(text: string): PriceParseResult {
  const cleaned = text.replace(/R\$/gi, '').replace(/\s/g, '');
  if (cleaned === '') return { ok: true, value: undefined };

  let numeric: string;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(cleaned)) {
    numeric = cleaned.replace(/\./g, '').replace(',', '.'); // 1.234,56
  } else if (/^\d+(,\d{1,2})?$/.test(cleaned)) {
    numeric = cleaned.replace(',', '.'); // 34,90
  } else if (/^\d+\.\d{1,2}$/.test(cleaned)) {
    numeric = cleaned; // 34.90
  } else {
    return { ok: false };
  }

  const value = Math.round(Number(numeric) * 100) / 100;
  if (!Number.isFinite(value) || value > LIMITS.maxPrice) return { ok: false };
  return { ok: true, value };
}

/** Valor para o campo de edição: `34.9` → `34,90`; sem preço → vazio. */
export function priceToInput(price: number | undefined): string {
  return price === undefined ? '' : price.toFixed(2).replace('.', ',');
}
