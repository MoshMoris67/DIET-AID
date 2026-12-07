import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/admin';
import { getSessionUser } from '@/lib/auth/session';
import { isServiceRoleConfigured } from '@/lib/env';
import { createToken, ensureRoom, isDailyConfigured, newRoomName, roomUrl } from '@/lib/video/daily';

const hits = new Map<string, number[]>();           // tiny per-instance limiter; the database window check is the real gate
const limited = (k: string) => { const now = Date.now(); const a = (hits.get(k) ?? []).filter((t) => now - t < 60_000); a.push(now); hits.set(k, a); return a.length > 12; };

export async function POST(request: NextRequest) {
  const user = await getSessionUser(); if (!user) return NextResponse.json({ reason: 'unauthenticated' }, { status: 401 });
  if (limited(user.id)) return NextResponse.json({ reason: 'rate_limited' }, { status: 429 });
  const body = z.object({ appointment_id: z.string().uuid() }).safeParse(await request.json().catch(() => null)); if (!body.success) return NextResponse.json({ reason: 'bad_request' }, { status: 400 });
  const supabase = await createClient();
  const { data } = await supabase.rpc('video_room_access', { p_appointment: body.data.appointment_id });          // role, ownership, status, payment and time window — all decided in the database
  const access = data?.[0];
  if (!access?.allowed) return NextResponse.json({ reason: access?.reason ?? 'not_authorised' }, { status: access?.reason === 'not_authorised' || !access ? 403 : 409 });
  if (!isDailyConfigured() || !isServiceRoleConfigured) return NextResponse.json({ reason: 'not_configured' }, { status: 503 });
  try {
    const svc = createServiceClient();
    const { data: room, error } = await svc.rpc('register_video_room', { p_appointment: body.data.appointment_id, p_provider: 'daily', p_room: newRoomName() });
    if (error || !room) throw new Error('room registration failed');
    const opensAt = new Date(access.opens_at!), closesAt = new Date(access.closes_at!);
    await ensureRoom(room, { opensAt, closesAt });
    const token = await createToken({ room, userName: user.fullName, userId: user.id, owner: access.role === 'nutritionist', opensAt, closesAt });
    await supabase.rpc('log_sensitive_access', { p_entity: 'video_room', p_entity_id: body.data.appointment_id });
    return NextResponse.json({ url: await roomUrl(room), token, role: access.role }, { headers: { 'Cache-Control': 'no-store' } });
  } catch { return NextResponse.json({ reason: 'provider_error' }, { status: 502 }); }
}
