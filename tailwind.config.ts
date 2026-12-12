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
        cream: c('cream'), sand: c('sand'), citrus: { DEFAULT: c('citrus'), soft: c('citrus-soft') }, sun: c('sun'),
        ink: { DEFAULT: c('ink'), muted: c('ink-muted') },
        line: c('line'),
        danger: c('danger'), warn: c('warn'),
      },
      fontFamily: { sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'Arial', 'sans-serif'], display: ['var(--font-display)', 'Georgia', 'serif'] },
      keyframes: {
        float: { '0%,100%': { transform: 'translate3d(0,0,0) rotate(0deg)' }, '50%': { transform: 'translate3d(0,-14px,0) rotate(2.5deg)' } },
        floatAlt: { '0%,100%': { transform: 'translate3d(0,0,0) rotate(0deg)' }, '50%': { transform: 'translate3d(0,12px,0) rotate(-3deg)' } },
        fadeUp: { from: { opacity: '0', transform: 'translate3d(0,22px,0)' }, to: { opacity: '1', transform: 'none' } },
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        scaleIn: { from: { opacity: '0', transform: 'scale(.94)' }, to: { opacity: '1', transform: 'none' } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        draw: { from: { strokeDashoffset: '320' }, to: { strokeDashoffset: '0' } },
      },
      animation: {
        float: 'float 7s ease-in-out infinite', 'float-slow': 'floatAlt 9s ease-in-out infinite', 'float-fast': 'float 5.5s ease-in-out infinite',
        'fade-up': 'fadeUp .9s cubic-bezier(.2,.7,.2,1) both', 'fade-in': 'fadeIn 1s ease-out both', 'scale-in': 'scaleIn 1s cubic-bezier(.2,.7,.2,1) both', draw: 'draw 1.3s .7s ease-out both',
      },
      boxShadow: { card: '0 1px 2px rgb(16 75 52 / 0.06), 0 4px 16px rgb(16 75 52 / 0.06)', lift: '0 8px 30px rgb(16 75 52 / 0.12)' },
      borderRadius: { xl2: '1.125rem' },
    },
  },
  plugins: [],
} satisfies Config;
