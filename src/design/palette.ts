/**
 * Paleta do site (referência: "Sabor & Mesa").
 *
 * Fonte única das cores: o Tailwind lê este módulo e `contrast.test.ts` confere
 * os pares texto/fundo realmente usados contra o WCAG 2.2 AA.
 */
export const palette = {
  /** Fundos escuros: cabeçalho, hero e rodapé. */
  espresso: { DEFAULT: '#1A120D', 800: '#241911', 700: '#34261B' },
  /** Faixa "Qualidade em cada detalhe". */
  forest: { DEFAULT: '#222B22', 700: '#2E3A2D' },

  /** Fundos claros. */
  cream: { DEFAULT: '#FBF7F0', 100: '#F4ECDF' },
  paper: '#FFFFFF',
  line: '#E3D8C5',

  /** Texto sobre fundo claro. */
  ink: '#2A1E16',
  muted: '#675849',
  /** Dourado escuro: preços e destaques em texto sobre fundo claro. */
  bronze: '#7F5A1C',

  /** Texto sobre fundo escuro. */
  onDark: '#F6EDE0',
  onDarkMuted: '#CDBDA9',

  /** Dourado de acento: botões, bordas e texto sobre fundo escuro. */
  gold: { DEFAULT: '#D9B26A', 600: '#B88B3D' },

  /** Estados. */
  leaf: { DEFAULT: '#2B5A21', soft: '#DDEBD4' },
  danger: { DEFAULT: '#A3362B', soft: '#F9E5E2' },
  warning: { DEFAULT: '#7A4B0E', soft: '#FBEBCB' },
} as const;
