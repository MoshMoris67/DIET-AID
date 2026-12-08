import { NextResponse } from 'next/server';

/** Liveness + configuration check for the host's health probe. Reveals only booleans, never values. */
export const dynamic = 'force-dynamic';
export function GET() {
  const has = (...k: string[]) => k.every((x) => Boolean(process.env[x]));
  return NextResponse.json({
    ok: true,
    configured: {
      database: has('NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY'),
      serverKey: has('SUPABASE_SERVICE_ROLE_KEY'),
      payments: has('PESAPAL_CONSUMER_KEY', 'PESAPAL_CONSUMER_SECRET', 'PESAPAL_IPN_ID'),
      video: has('DAILY_API_KEY'),
      email: has('RESEND_API_KEY', 'EMAIL_FROM'),
      scheduler: has('CRON_SECRET'),
      publicUrl: has('NEXT_PUBLIC_SITE_URL') && !String(process.env.NEXT_PUBLIC_SITE_URL).includes('localhost'),
    },
  }, { headers: { 'Cache-Control': 'no-store' } });
}
