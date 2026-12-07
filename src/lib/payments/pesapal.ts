import 'server-only';

/**
 * Pesapal API 3.0 adapter (Uganda: UGX, MTN/Airtel mobile money, cards, bank).
 * Server-side only. Credentials come from env: PESAPAL_CONSUMER_KEY, PESAPAL_CONSUMER_SECRET,
 * PESAPAL_ENV=sandbox|live, PESAPAL_IPN_ID (registered once via registerIpn()).
 * Payment state is NEVER inferred from the browser redirect or IPN body: the only trusted source is getTransactionStatus().
 */
const BASES = { sandbox: 'https://cybqa.pesapal.com/pesapalv3', live: 'https://pay.pesapal.com/v3' } as const;

export class PaymentsNotConfiguredError extends Error {
  constructor() { super('Pesapal is not configured (PESAPAL_CONSUMER_KEY / PESAPAL_CONSUMER_SECRET missing)'); }
}
export const isPesapalConfigured = () => Boolean(process.env.PESAPAL_CONSUMER_KEY && process.env.PESAPAL_CONSUMER_SECRET);
const base = () => BASES[process.env.PESAPAL_ENV === 'live' ? 'live' : 'sandbox'];

let cached: { token: string; expires: number } | null = null;
async function call<T>(path: string, init: { method?: string; body?: unknown } = {}, auth = true): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', 'Content-Type': 'application/json' };
  if (auth) headers.Authorization = `Bearer ${await token()}`;
  const res = await fetch(`${base()}${path}`, { method: init.method ?? 'GET', headers, body: init.body ? JSON.stringify(init.body) : undefined, cache: 'no-store' });
  const json = (await res.json().catch(() => ({}))) as T & { error?: { message?: string } | null };
  if (!res.ok || (json as { error?: { message?: string } | null }).error) throw new Error(`Pesapal ${path} failed (${res.status}): ${(json as { error?: { message?: string } }).error?.message ?? 'unknown error'}`);
  return json;
}
async function token(): Promise<string> {
  if (!isPesapalConfigured()) throw new PaymentsNotConfiguredError();
  if (cached && cached.expires > Date.now() + 30_000) return cached.token;
  const r = await call<{ token: string; expiryDate: string }>('/api/Auth/RequestToken', { method: 'POST', body: { consumer_key: process.env.PESAPAL_CONSUMER_KEY, consumer_secret: process.env.PESAPAL_CONSUMER_SECRET } }, false);
  cached = { token: r.token, expires: new Date(r.expiryDate).getTime() };
  return r.token;
}

/** One-time setup: registers the IPN (callback) URL and returns the id to store in PESAPAL_IPN_ID. */
export async function registerIpn(url: string): Promise<string> {
  const r = await call<{ ipn_id: string }>('/api/URLSetup/RegisterIPN', { method: 'POST', body: { url, ipn_notification_type: 'GET' } });
  return r.ipn_id;
}

export type SubmitOrder = { reference: string; amount: number; currency: string; description: string; callbackUrl: string; customer: { email: string; phone?: string | null; name: string } };
export async function submitOrder(o: SubmitOrder): Promise<{ orderTrackingId: string; redirectUrl: string }> {
  const ipn = process.env.PESAPAL_IPN_ID;
  if (!ipn) throw new Error('PESAPAL_IPN_ID is not set; register the IPN URL first');
  const [first, ...rest] = o.customer.name.trim().split(/\s+/);
  const r = await call<{ order_tracking_id: string; redirect_url: string }>('/api/Transactions/SubmitOrderRequest', {
    method: 'POST',
    body: { id: o.reference, currency: o.currency, amount: o.amount, description: o.description.slice(0, 100), callback_url: o.callbackUrl, notification_id: ipn,
      billing_address: { email_address: o.customer.email, phone_number: o.customer.phone ?? undefined, first_name: first, last_name: rest.join(' ') || undefined, country_code: 'UG' } },
  });
  return { orderTrackingId: r.order_tracking_id, redirectUrl: r.redirect_url };
}

export type PesapalStatus = { state: 'successful' | 'failed' | 'pending' | 'reversed'; amount: number; currency: string; method: string | null; confirmationCode: string | null; merchantReference: string; raw: unknown };
/** Authoritative status lookup (server-to-server). status_code: 0 invalid, 1 completed, 2 failed, 3 reversed. */
export async function getTransactionStatus(orderTrackingId: string): Promise<PesapalStatus> {
  const r = await call<{ status_code: number; amount: number; currency: string; payment_method: string | null; confirmation_code: string | null; merchant_reference: string }>(`/api/Transactions/GetTransactionStatus?orderTrackingId=${encodeURIComponent(orderTrackingId)}`);
  const state = r.status_code === 1 ? 'successful' : r.status_code === 2 ? 'failed' : r.status_code === 3 ? 'reversed' : 'pending';
  return { state, amount: r.amount, currency: r.currency, method: r.payment_method, confirmationCode: r.confirmation_code, merchantReference: r.merchant_reference, raw: r };
}
