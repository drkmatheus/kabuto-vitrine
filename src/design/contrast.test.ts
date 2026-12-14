import { describe, expect, it } from 'vitest';
import { palette } from './palette';

/** Luminância relativa e razão de contraste conforme WCAG 2.2. */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [
    number,
    number,
    number,
  ];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

/** [descrição, texto, fundo, mínimo]. 4.5 para texto, 3 para componentes de UI. */
const PAIRS: [string, string, string, number][] = [
  ['texto principal sobre creme', palette.ink, palette.cream.DEFAULT, 4.5],
  ['texto principal sobre cartão', palette.ink, palette.paper, 4.5],
  ['texto principal sobre linho', palette.ink, palette.cream[100], 4.5],
  ['texto secundário sobre creme', palette.muted, palette.cream.DEFAULT, 4.5],
  ['texto secundário sobre cartão', palette.muted, palette.paper, 4.5],
  ['texto secundário sobre linho', palette.muted, palette.cream[100], 4.5],
  ['preço (vermelho escuro) sobre cartão', palette.crimson[700], palette.paper, 4.5],
  ['preço (vermelho escuro) sobre creme', palette.crimson[700], palette.cream.DEFAULT, 4.5],
  ['rótulo (vermelho escuro) sobre linho', palette.crimson[700], palette.cream[100], 4.5],
  ['texto claro sobre night', palette.onDark, palette.night.DEFAULT, 4.5],
  ['texto claro atenuado sobre night', palette.onDarkMuted, palette.night.DEFAULT, 4.5],
  ['texto claro atenuado sobre night 800', palette.onDarkMuted, palette.night[800], 4.5],
  ['vermelho claro sobre night (links, rótulos, contorno)', palette.crimson[400], palette.night.DEFAULT, 4.5],
  ['vermelho claro sobre night 800 (aviso de demonstração)', palette.crimson[400], palette.night[800], 4.5],
  ['texto escuro sobre a seleção de texto', palette.night.DEFAULT, palette.crimson[400], 4.5],
  ['texto claro sobre botão vermelho', palette.paper, palette.crimson.DEFAULT, 4.5],
  ['texto claro sobre botão vermelho (hover)', palette.paper, palette.crimson[700], 4.5],
  ['texto claro sobre faixa vermelha', palette.onDark, palette.crimson[700], 4.5],
  ['texto claro atenuado sobre faixa vermelha', palette.onDarkMuted, palette.crimson[700], 4.5],
  ['texto vermelho escuro sobre botão de contorno claro (hover)', palette.crimson[700], palette.onDark, 4.5],
  ['texto claro sobre botão ativo (night)', palette.onDark, palette.night.DEFAULT, 4.5],
  ['status "Publicado"', palette.leaf.DEFAULT, palette.leaf.soft, 4.5],
  ['erro sobre fundo suave', palette.danger.DEFAULT, palette.danger.soft, 4.5],
  ['erro sobre creme', palette.danger.DEFAULT, palette.cream.DEFAULT, 4.5],
  ['erro sobre cartão', palette.danger.DEFAULT, palette.paper, 4.5],
  ['aviso sobre fundo suave', palette.warning.DEFAULT, palette.warning.soft, 4.5],
  ['texto sobre botão de perigo', palette.paper, palette.danger.DEFAULT, 4.5],
  // Componentes de interface (WCAG 1.4.11): bordas de campos e foco.
  ['borda de campo sobre cartão', palette.muted, palette.paper, 3],
  ['anel de foco (vermelho escuro) sobre creme', palette.crimson[700], palette.cream.DEFAULT, 3],
  ['anel de foco (vermelho escuro) sobre cartão', palette.crimson[700], palette.paper, 3],
  ['anel de foco (vermelho escuro) sobre linho', palette.crimson[700], palette.cream[100], 3],
  ['anel de foco sobre night', palette.crimson[400], palette.night.DEFAULT, 3],
  ['anel de foco (claro) sobre faixa vermelha', palette.onDark, palette.crimson[700], 3],
];

describe('contraste de cores (WCAG 2.2 AA)', () => {
  it.each(PAIRS)('%s', (_label, foreground, background, minimum) => {
    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(minimum);
  });

  it('a razão preto/branco é 21:1 (sanidade do cálculo)', () => {
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 0);
  });
});
