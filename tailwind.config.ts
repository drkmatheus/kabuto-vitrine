import type { Config } from 'tailwindcss';
import { palette } from './src/design/palette';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: palette,
      fontFamily: {
        display: ['"Playfair Display Variable"', 'Georgia', 'serif'],
        sans: ['"Inter Variable"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(42,30,22,0.05), 0 8px 24px -12px rgba(42,30,22,0.18)',
        lift: '0 2px 4px rgba(42,30,22,0.06), 0 18px 36px -14px rgba(42,30,22,0.28)',
      },
      maxWidth: { page: '72rem' },
    },
  },
  plugins: [],
} satisfies Config;
