import { Card, PageHeader } from '@/components/ui';
import { SettingsForm, ServiceForm } from '@/components/portal/SettingsForms';
import { createClient } from '@/lib/supabase/server';
import { requirePermission } from '@/lib/auth/session';
import { Badge } from '@/components/ui';
import { isServiceRoleConfigured } from '@/lib/env';
export const metadata = { title: 'Settings' };
const INTEGRATIONS: [string, boolean, string][] = [
  ['Database & authentication (Supabase)', Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY), 'NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY'],
  ['Server key (account creation, payments, receipts)', isServiceRoleConfigured, 'SUPABASE_SERVICE_ROLE_KEY'],
  ['Payments — Pesapal', Boolean(process.env.PESAPAL_CONSUMER_KEY && process.env.PESAPAL_CONSUMER_SECRET && process.env.PESAPAL_IPN_ID), 'PESAPAL_CONSUMER_KEY, PESAPAL_CONSUMER_SECRET, PESAPAL_IPN_ID (run scripts/register-pesapal-ipn.mjs), PESAPAL_ENV'],
  ['Video consultations — Daily', Boolean(process.env.DAILY_API_KEY), 'DAILY_API_KEY, DAILY_DOMAIN'],
  ['Email — Resend', Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM), 'RESEND_API_KEY, EMAIL_FROM'],
  ['Email sweep endpoint (/api/cron/maintenance)', Boolean(process.env.CRON_SECRET), 'CRON_SECRET and an external scheduler calling the endpoint (the in-database scheduler already runs holds, balances and reminders every 5 minutes)'],
  ['Public site URL', Boolean(process.env.NEXT_PUBLIC_SITE_URL && !process.env.NEXT_PUBLIC_SITE_URL.includes('localhost')), 'NEXT_PUBLIC_SITE_URL set to your public address'],
];
export default async function Page() {
  await requirePermission('settings.manage');
  const supabase = await createClient();
  const [{ data: rows }, { data: svcs }] = await Promise.all([supabase.from('business_settings').select('key,value').like('key', 'booking.%'), supabase.from('consultation_services').select('id,name,duration_minutes').order('sort_order')]);
  const values = Object.fromEntries((rows ?? []).map((r) => [r.key, Number(r.value)]));
  return (<><PageHeader title="Settings" description="Business rules live here, not in code." />
    <div className="space-y-6"><Card><h2 className="mb-1 font-semibold">Integrations</h2><p className="mb-4 text-sm text-ink-muted">Which services are connected on this deployment. Secret values are never shown.</p>
      <ul className="divide-y divide-line text-sm">{INTEGRATIONS.map(([name, ok, need]) => <li key={name} className="flex items-start justify-between gap-4 py-3"><div><p className="font-medium">{name}</p>{!ok && <p className="text-xs text-ink-muted">Needs: {need}</p>}</div><Badge tone={ok ? 'green' : 'amber'}>{ok ? 'Configured' : 'Not configured'}</Badge></li>)}</ul></Card><Card><h2 className="mb-4 font-semibold">Booking & payment rules</h2><SettingsForm values={values} /></Card>
      <Card><h2 className="mb-4 font-semibold">Consultation durations</h2><div className="space-y-3">{(svcs ?? []).map((s) => <ServiceForm key={s.id} svc={s} />)}</div></Card></div></>);
}
