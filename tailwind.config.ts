import type { Config } from 'tailwindcss';
// Brand tokens are CSS variables (see src/styles/globals.css) so the palette can be re-pointed to the official logo in one place.
const c = (v: string) => `rgb(var(--${v}) / <alpha-value>)`;
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: c('brand'), deep: c('brand-deep'), fresh: c('brand-fresh'), soft: c('brand-soft') },
        gold: { DEFAULT: c('gold'), soft: c('gold-soft'), bright: c('gold-bright'), ink: c('gold-ink') },
        surface: { DEFAULT: c('surface'), card: c('card') },
        ink: { DEFAULT: c('ink'), muted: c('ink-muted') },
        line: c('line'),
        danger: c('danger'), warn: c('warn'),
      },
      fontFamily: { sans: ['var(--font-sans)'], display: ['var(--font-display)'] },
      boxShadow: { card: '0 1px 2px rgb(16 75 52 / 0.06), 0 4px 16px rgb(16 75 52 / 0.06)', lift: '0 8px 30px rgb(16 75 52 / 0.12)' },
      borderRadius: { xl2: '1.125rem' },
    },
  },
  plugins: [],
} satisfies Config;
