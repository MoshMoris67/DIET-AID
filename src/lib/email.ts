import 'server-only';
import { createServiceClient } from '@/lib/supabase/admin';
import { isServiceRoleConfigured, siteUrl } from '@/lib/env';

/** Transactional email via Resend's HTTP API. Reports "not configured" instead of pretending to send. */
export const isEmailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

async function send(to: string, subject: string, text: string): Promise<void> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, text }),
  });
  if (!res.ok) throw new Error(`Email provider error ${res.status}`);
}

/** Sends any notification that has not yet been emailed. Each row is marked sent only after the provider accepts it. */
export async function sendPendingEmails(limit = 50): Promise<{ sent: number; failed: number; skipped?: string }> {
  if (!isServiceRoleConfigured) return { sent: 0, failed: 0, skipped: 'service role not configured' };
  if (!isEmailConfigured()) return { sent: 0, failed: 0, skipped: 'email provider not configured (RESEND_API_KEY / EMAIL_FROM)' };
  const svc = createServiceClient();
  const { data } = await svc.from('notifications').select('id,title,body,link,user_profiles(email)').is('email_sent_at', null).order('created_at').limit(limit);
  let sent = 0, failed = 0;
  for (const n of (data ?? []) as unknown as { id: string; title: string; body: string | null; link: string | null; user_profiles: { email: string } | null }[]) {
    if (!n.user_profiles?.email) continue;
    try {
      await send(n.user_profiles.email, n.title, `${n.body ?? ''}${n.link ? `\n\n${siteUrl}${n.link}` : ''}\n\n— Diet Aid Nutrition Consultants`);
      await svc.from('notifications').update({ email_sent_at: new Date().toISOString() }).eq('id', n.id); sent++;
    } catch { failed++; }
  }
  return { sent, failed };
}
