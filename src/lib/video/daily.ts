import 'server-only';
import { randomBytes } from 'node:crypto';

/**
 * Daily (daily.co) REST adapter. SERVER ONLY — DAILY_API_KEY never reaches the browser.
 * Rooms are private, expire with the consultation window, and have recording left OFF (it is only ever enabled by an explicit room property, which we never set).
 */
const base = () => process.env.DAILY_API_BASE ?? 'https://api.daily.co/v1';
export const isDailyConfigured = () => Boolean(process.env.DAILY_API_KEY);
export const newRoomName = () => `da-${randomBytes(10).toString('hex')}`;     // unguessable

async function daily<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<{ status: number; json: T }> {
  const res = await fetch(`${base()}${path}`, { method: init.method ?? 'GET', headers: { Authorization: `Bearer ${process.env.DAILY_API_KEY}`, 'Content-Type': 'application/json' }, body: init.body ? JSON.stringify(init.body) : undefined, cache: 'no-store' });
  return { status: res.status, json: (await res.json().catch(() => ({}))) as T };
}

export async function ensureRoom(name: string, win: { opensAt: Date; closesAt: Date }): Promise<void> {
  const r = await daily<{ info?: string; error?: string }>('/rooms', { method: 'POST', body: {
    name, privacy: 'private',
    properties: { nbf: Math.floor(win.opensAt.getTime() / 1000), exp: Math.floor(win.closesAt.getTime() / 1000), max_participants: 3, eject_at_room_exp: true, enable_knocking: false, enable_chat: true },
  } });
  if (r.status === 200) return;
  const exists = await daily(`/rooms/${encodeURIComponent(name)}`);       // idempotent: already created by an earlier join
  if (exists.status !== 200) throw new Error(`Daily room creation failed (${r.status})`);
}

export async function createToken(o: { room: string; userName: string; userId: string; owner: boolean; opensAt: Date; closesAt: Date }): Promise<string> {
  const now = Date.now(); const exp = Math.min(o.closesAt.getTime(), now + 3 * 3600_000);
  const r = await daily<{ token?: string }>('/meeting-tokens', { method: 'POST', body: { properties: { room_name: o.room, user_name: o.userName, user_id: o.userId, is_owner: o.owner, nbf: Math.floor(Math.max(o.opensAt.getTime(), now - 60_000) / 1000), exp: Math.floor(exp / 1000) } } });
  if (!r.json.token) throw new Error(`Daily token creation failed (${r.status})`);
  return r.json.token;
}

let domainCache: string | null = null;
export async function roomUrl(name: string): Promise<string> {
  if (!domainCache) {
    domainCache = process.env.DAILY_DOMAIN ?? null;
    if (!domainCache) { const r = await daily<{ domain_name?: string }>('/'); domainCache = r.json.domain_name ?? null; }
  }
  if (!domainCache) throw new Error('Daily domain unknown (set DAILY_DOMAIN)');
  return `https://${domainCache}.daily.co/${name}`;
}
