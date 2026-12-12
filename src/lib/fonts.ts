import localFont from 'next/font/local';

/** Self-hosted (no third-party font requests): Fraunces for editorial headlines, DM Sans for text. */
export const display = localFont({
  src: [{ path: '../assets/fonts/Fraunces-roman.woff2', style: 'normal', weight: '300 700' }, { path: '../assets/fonts/Fraunces-italic.woff2', style: 'italic', weight: '300 700' }],
  variable: '--font-display', display: 'swap', fallback: ['Georgia', 'serif'],
});
export const sans = localFont({ src: '../assets/fonts/DMSans.woff2', variable: '--font-sans', weight: '400 700', display: 'swap', fallback: ['system-ui', 'Segoe UI', 'Arial', 'sans-serif'] });
