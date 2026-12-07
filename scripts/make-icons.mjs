// Renders PNG icons from public/icons/icon.svg using the pre-installed Chromium (Playwright).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFileSync } from 'node:fs';
const svg = readFileSync(new URL('../public/icons/icon.svg', import.meta.url), 'utf8');
const browser = await chromium.launch();
const render = async (size, file, maskable = false) => {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  const inner = maskable ? `<div style="width:${size}px;height:${size}px;background:#176B45;display:flex;align-items:center;justify-content:center"><div style="width:${size * 0.7}px;height:${size * 0.7}px">${svg}</div></div>` : `<div style="width:${size}px;height:${size}px">${svg}</div>`;
  await page.setContent(`<body style="margin:0">${inner}</body>`);
  await page.evaluate(() => document.querySelectorAll('svg').forEach((s) => { s.setAttribute('width', '100%'); s.setAttribute('height', '100%'); }));
  await page.screenshot({ path: new URL(`../public/icons/${file}`, import.meta.url).pathname, omitBackground: true });
  await page.close();
};
await render(192, 'icon-192.png'); await render(512, 'icon-512.png'); await render(512, 'icon-maskable-512.png', true);
await browser.close();
