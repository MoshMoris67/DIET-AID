// One-off helper: registers your public IPN URL with Pesapal and prints the id to store as PESAPAL_IPN_ID.
//   PESAPAL_ENV=sandbox PESAPAL_CONSUMER_KEY=... PESAPAL_CONSUMER_SECRET=... node scripts/register-pesapal-ipn.mjs https://your-site.example
const [site] = process.argv.slice(2);
const key = process.env.PESAPAL_CONSUMER_KEY, secret = process.env.PESAPAL_CONSUMER_SECRET;
if (!site || !/^https:\/\//.test(site) || !key || !secret) { console.error('usage: PESAPAL_CONSUMER_KEY=… PESAPAL_CONSUMER_SECRET=… [PESAPAL_ENV=live] node scripts/register-pesapal-ipn.mjs https://your-site.example'); process.exit(1); }
const base = process.env.PESAPAL_ENV === 'live' ? 'https://pay.pesapal.com/v3' : 'https://cybqa.pesapal.com/pesapalv3';
const call = async (path, body, token) => {
  const res = await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({})); if (!res.ok || json.error) throw new Error(`${path}: ${res.status} ${JSON.stringify(json.error ?? json)}`); return json;
};
const { token } = await call('/api/Auth/RequestToken', { consumer_key: key, consumer_secret: secret });
const ipn = await call('/api/URLSetup/RegisterIPN', { url: `${site.replace(/\/$/, '')}/api/payments/pesapal/ipn`, ipn_notification_type: 'GET' }, token);
console.log(`Registered. Set this environment variable:\n\nPESAPAL_IPN_ID=${ipn.ipn_id}\n`);
