import { timingSafeEqual } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { createServiceClient } from '@/lib/supabase/admin';
import { sendPendingEmails } from '@/lib/email';
import { isServiceRoleConfigured } from '@/lib/env';

/** Call every 5 minutes with `Authorization: Bearer $CRON_SECRET`: releases expired holds, flags balances due, queues + emails reminders. */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET; const given = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  const ok = Boolean(secret) && given.length === secret!.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret!));
  if (!ok) return NextResponse.json({ error: 'unauthorised' }, { status: 401 });
  if (!isServiceRoleConfigured) return NextResponse.json({ error: 'service role not configured' }, { status: 503 });
  const { data, error } = await createServiceClient().rpc('run_booking_maintenance');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ maintenance: data, email: await sendPendingEmails() });
}
