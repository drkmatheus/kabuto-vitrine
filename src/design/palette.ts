/**
 * Paleta do site (referência: logo e fachada do Restaurante Kabuto — preto e
 * vermelho, com creme nas áreas de leitura).
 *
 * Fonte única das cores: o Tailwind lê este módulo e `contrast.test.ts` confere
 * os pares texto/fundo realmente usados contra o WCAG 2.2 AA.
 */
export const palette = {
  /** Fundos escuros: cabeçalho, hero e rodapé (o preto do logo e do portão). */
  night: { DEFAULT: '#0B0909', 800: '#171212', 700: '#271D1D' },

  /** Fundos claros. */
  cream: { DEFAULT: '#FBF7F0', 100: '#F4ECDF' },
  paper: '#FFFFFF',
  line: '#E3D8C5',

  /** Texto sobre fundo claro. */
  ink: '#201817',
  muted: '#5F5551',

  /** Texto sobre fundo escuro. */
  onDark: '#F8F3EE',
  onDarkMuted: '#D3C9C3',

  /** Vermelho da marca (kanji do logo e paredes da fachada). */
  crimson: {
    /** Preenchimentos: botões, avatar, aba ativa. Texto claro por cima. */
    DEFAULT: '#D4161B',
    /** Sobre fundo claro (preços, rótulos, foco), hover dos botões e faixa "Sobre". */
    700: '#A8121A',
    /** Sobre fundo escuro: rótulos, bordas, links ativos e a marca do logo. */
    400: '#F72A2F',
  },

  /** Estados. */
  leaf: { DEFAULT: '#2B5A21', soft: '#DDEBD4' },
  danger: { DEFAULT: '#A3362B', soft: '#F9E5E2' },
  warning: { DEFAULT: '#7A4B0E', soft: '#FBEBCB' },
} as const;
