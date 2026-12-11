import 'server-only';
import { headers } from 'next/headers';
import { createServiceClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured } from '@/lib/env';

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown';
}
/** Fixed-window limiter backed by the database (shared across all server instances). Fails OPEN if the limiter itself is unavailable, so an outage can never lock customers out. */
export async function allow(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  if (!isServiceRoleConfigured) return true;
  try {
    const { data, error } = await createServiceClient().rpc('check_rate_limit', { p_key: key, p_limit: limit, p_window_seconds: windowSeconds });
    return error ? true : data === true;
  } catch { return true; }
}
