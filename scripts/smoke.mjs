// Post-deploy smoke test:  node scripts/smoke.mjs https://your-site.onrender.com
const base = (process.argv[2] ?? '').replace(/\/$/, '');
if (!/^https?:\/\//.test(base)) { console.error('usage: node scripts/smoke.mjs <site-url>'); process.exit(1); }
let failed = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) failed++; };
const get = (p, o = {}) => fetch(base + p, { redirect: 'manual', ...o });
const h = await (await get('/api/health')).json(); ok(h.ok === true, 'health endpoint answers');
for (const [k, v] of Object.entries(h.configured)) console.log(v ? '  ✔' : '  ○', k, v ? 'configured' : 'NOT configured');
for (const p of ['/', '/about', '/services', '/nutritionists', '/shop', '/contact', '/login', '/register', '/privacy', '/offline']) { const r = await get(p); ok(r.status === 200, `${p} → ${r.status}`); }
for (const p of ['/account', '/admin', '/nutritionist']) { const r = await get(p); ok([301, 302, 303, 307, 308].includes(r.status) && /\/login/.test(r.headers.get('location') ?? ''), `${p} requires sign-in`); }
const r = await get('/'); ok(r.headers.get('x-frame-options') === 'DENY' && r.headers.get('x-content-type-options') === 'nosniff', 'security headers present'); ok(!r.headers.get('x-powered-by'), 'framework banner hidden');
const m = await get('/manifest.webmanifest'); ok(m.status === 200 && (await m.json()).name?.includes('Diet Aid'), 'PWA manifest'); ok((await get('/sw.js')).status === 200, 'service worker'); ok((await get('/icons/icon-512.png')).status === 200, 'app icon');
ok((await get('/api/cron/maintenance')).status === 401, 'maintenance endpoint refuses unauthenticated calls'); ok((await get('/admin/finance/export?from=2026-01-01&to=2026-12-31')).status !== 200, 'finance export refuses signed-out users');
const ipn = await get('/api/payments/pesapal/ipn'); ok(ipn.status === 500 || ipn.status === 200, 'payment callback endpoint is reachable');
console.log(failed ? `\n${failed} check(s) failed` : '\nAll smoke checks passed'); process.exit(failed ? 1 : 0);
